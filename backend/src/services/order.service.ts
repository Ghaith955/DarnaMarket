import { Types } from 'mongoose';
import { env, rules } from '../config/env';
import { ZONES, Zone, FREE_SHIPPING_FROM_MILLIMES } from '../config/shipping';
import { Order, OrderDoc, OrderStatus } from '../models/order.model';
import { Product } from '../models/product.model';
import { User } from '../models/user.model';
import { nextSeq } from '../models/counter.model';
import { taxSummary } from '../utils/money';
import { ApiError, badRequest, conflict, notFound } from '../utils/apiError';
import * as stock from './stock.service';
import { issueCreditNote, issueInvoice, orderLines, DELIVERY_VAT } from './invoice.service';
import { gatewayClient, gatewayState, GatewayUnavailable } from '../gateway/gateway';
import { sendMail } from './mail.service';

// ─── Machine à états (fiche paiement, section 5) ──────────────────────────────
export const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  TO_CONFIRM: ['PREPARING', 'CANCELLED'],
  VALIDATED: ['PAID', 'EXPIRED', 'CANCELLED'],
  PAID: ['PREPARING', 'CANCELLED'],
  EXPIRED: ['PAID', 'REFUNDED'], // seulement par la règle « paiement tardif »
  PREPARING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'RETURNED'],
  DELIVERED: ['RETURNED'],
  CANCELLED: [],
  RETURNED: [],
  REFUNDED: [],
};

/**
 * Changement de statut atomique : ne s'applique que si la commande est encore dans l'un des statuts de départ.
 * Une notification en retard ne peut donc jamais réactiver une commande annulée ou expirée par erreur.
 */
async function transition(id: Types.ObjectId | string, from: OrderStatus[], to: OrderStatus, by: string, note?: string, set: Record<string, unknown> = {}) {
  const allowed = from.filter(f => TRANSITIONS[f].includes(to));
  const o = await Order.findOneAndUpdate(
    { _id: id, status: { $in: allowed } },
    { $set: { status: to, ...set }, $push: { history: { to, by, note, at: new Date() } } },
    { returnDocument: 'after' },
  );
  return o as OrderDoc | null;
}

async function mustTransition(o: OrderDoc, from: OrderStatus[], to: OrderStatus, by: string, note?: string, set: Record<string, unknown> = {}) {
  const r = await transition(o._id, from, to, by, note, set);
  if (!r) throw conflict('INVALID_TRANSITION', `Passage « ${o.status} → ${to} » refusé`);
  return r;
}

const lines = (o: OrderDoc) => o.items.map(i => ({ product: i.product, quantity: i.quantity }));
const fmt = (m: number) => `${(m / 1000).toFixed(3)} TND`;

async function mailCustomer(o: OrderDoc, subject: string, text: string) {
  const u = await User.findById(o.customer);
  if (u) await sendMail(u.email, `[Darna Market] ${subject} — ${o.number}`, text);
}

// ─── Création de commande ─────────────────────────────────────────────────────
export interface PlaceInput {
  items: { productId: string; quantity: number }[];
  shipping: { fullName: string; phone: string; street: string; city: string; zip: string; zone: Zone };
  paymentMethod: 'CASH_ON_DELIVERY' | 'CARD';
}

/** Devis : prix relus en base (jamais ceux du navigateur), frais de livraison et TVA par taux. */
export async function quote(items: PlaceInput['items'], zone: Zone) {
  if (!items.length) throw badRequest('CART_EMPTY', 'Le panier est vide');
  const merged = new Map<string, number>();
  for (const it of items) {
    if (!Number.isInteger(it.quantity) || it.quantity < 1) throw badRequest('BAD_QUANTITY', 'Quantité invalide');
    merged.set(it.productId, (merged.get(it.productId) ?? 0) + it.quantity);
  }
  const ids = [...merged.keys()];
  if (ids.some(i => !Types.ObjectId.isValid(i))) throw badRequest('BAD_PRODUCT', 'Produit invalide');
  const products = await Product.find({ _id: { $in: ids } });
  const resolved = ids.map(pid => {
    const p = products.find(x => x.id === pid);
    if (!p || p.status !== 'APPROVED') throw conflict('UNAVAILABLE', 'Produit indisponible', { productId: pid });
    const qty = merged.get(pid)!;
    if (p.stock - p.reserved < qty) throw conflict('OUT_OF_STOCK', 'Stock insuffisant', { productId: pid, title: p.title, available: Math.max(0, p.stock - p.reserved) });
    return { p, qty };
  });
  const z = ZONES[zone];
  if (!z) throw badRequest('BAD_ZONE', 'Zone de livraison inconnue');
  const itemsTtc = resolved.reduce((s, r) => s + r.p.priceMillimes * r.qty, 0);
  const deliveryFeeMillimes = itemsTtc >= FREE_SHIPPING_FROM_MILLIMES ? 0 : z.feeMillimes;
  const tax = taxSummary([
    ...resolved.map(r => ({ quantity: r.qty, unitTtc: r.p.priceMillimes, vatRate: r.p.vatRate })),
    ...(deliveryFeeMillimes ? [{ quantity: 1, unitTtc: deliveryFeeMillimes, vatRate: DELIVERY_VAT }] : []),
  ]);
  const codAllowed = z.cod && tax.ttc <= rules.codMaxMillimes;
  return { resolved, deliveryFeeMillimes, tax, codAllowed, codReason: !z.cod ? 'ZONE' : tax.ttc > rules.codMaxMillimes ? 'MAX_AMOUNT' : null };
}

async function riskFlags(customerId: string, totalMillimes: number, s: PlaceInput['shipping']) {
  const flags: string[] = [];
  const delivered = await Order.countDocuments({ customer: customerId, status: 'DELIVERED' });
  if (!delivered) flags.push('NEW_CUSTOMER');
  if (totalMillimes > 1_000_000) flags.push('HIGH_AMOUNT');
  if (!/^\d{4}$/.test(s.zip) || s.street.trim().length < 6) flags.push('INCOMPLETE_ADDRESS');
  const recent = await Order.countDocuments({ customer: customerId, createdAt: { $gt: new Date(Date.now() - 3600_000) } });
  if (recent >= 2) flags.push('REPEATED_ORDERS');
  return flags;
}

export async function placeOrder(customerId: string, input: PlaceInput, idempotencyKey: string) {
  // Double clic / renvoi : même clé → même commande, aucune seconde réservation.
  const existing = await Order.findOne({ customer: customerId, idempotencyKey });
  if (existing) return { order: existing as OrderDoc, payUrl: existing.paymentMethod === 'CARD' && existing.status === 'VALIDATED' ? await payUrlFor(existing as OrderDoc) : undefined, replay: true };

  const q = await quote(input.items, input.shipping.zone);
  const isCard = input.paymentMethod === 'CARD';
  if (!isCard && !q.codAllowed) {
    throw badRequest('COD_NOT_ALLOWED', q.codReason === 'ZONE' ? 'Paiement à la livraison indisponible pour cette zone' : `Paiement à la livraison limité à ${fmt(rules.codMaxMillimes)}`);
  }
  if (isCard && gatewayState.isDown()) {
    throw new ApiError(503, 'GATEWAY_DOWN', 'Le paiement par carte est momentanément indisponible. Votre panier est conservé : vous pouvez payer à la livraison.');
  }

  const stockLines = q.resolved.map(r => ({ product: r.p._id, quantity: r.qty }));
  const res = await stock.reserve(stockLines);
  if (!res.ok) {
    const p = q.resolved.find(r => r.p.id === res.product)?.p;
    throw conflict('OUT_OF_STOCK', 'Un article vient de devenir indisponible', { productId: res.product, title: p?.title });
  }

  let order: OrderDoc;
  try {
    order = await Order.create({
      number: `CMD-${String(await nextSeq('order')).padStart(6, '0')}`,
      customer: customerId,
      idempotencyKey,
      items: q.resolved.map(r => ({
        product: r.p._id, vendor: r.p.vendor, sku: r.p.sku, title: r.p.title, image: r.p.images[0],
        unitMillimes: r.p.priceMillimes, vatRate: r.p.vatRate, quantity: r.qty,
      })),
      shipping: input.shipping,
      paymentMethod: input.paymentMethod,
      deliveryFeeMillimes: q.deliveryFeeMillimes,
      totalHtMillimes: q.tax.ht,
      totalVatMillimes: q.tax.vat,
      totalMillimes: q.tax.ttc,
      currency: rules.currency,
      status: isCard ? 'VALIDATED' : 'TO_CONFIRM',
      stockState: 'RESERVED',
      expiresAt: isCard ? new Date(Date.now() + rules.cardExpiryMinutes * 60_000) : undefined,
      payment: { status: isCard ? 'PENDING' : 'TO_COLLECT' },
      riskFlags: isCard ? [] : await riskFlags(customerId, q.tax.ttc, input.shipping),
      history: [{ to: isCard ? 'VALIDATED' : 'TO_CONFIRM', by: 'client', note: 'Commande validée, stock réservé' }],
    }) as OrderDoc;
  } catch (e) {
    await stock.release(stockLines);
    if ((e as { code?: number }).code === 11000) {
      const again = await Order.findOne({ customer: customerId, idempotencyKey });
      if (again) return { order: again as OrderDoc, replay: true };
    }
    throw e;
  }

  let payUrl: string | undefined;
  if (isCard) {
    try {
      payUrl = await payUrlFor(order);
    } catch (e) {
      if (e instanceof GatewayUnavailable) {
        await cancelInternal(order, 'système', 'Passerelle indisponible à la création du paiement');
        throw new ApiError(503, 'GATEWAY_DOWN', 'Le paiement par carte est momentanément indisponible. Votre panier est conservé : vous pouvez payer à la livraison.');
      }
      throw e;
    }
  } else {
    await mailCustomer(order, 'Commande reçue', `Merci ! Votre commande ${order.number} (${fmt(order.totalMillimes)}) est à confirmer : notre équipe va vous appeler. Paiement en espèces à la livraison.`);
  }
  return { order, payUrl, replay: false };
}

async function payUrlFor(o: OrderDoc) {
  const s = await gatewayClient.createSession({
    orderRef: o.number,
    amountMillimes: o.totalMillimes,
    currency: o.currency ?? rules.currency,
    returnUrl: `/pay/return/${o._id}`,
    notifyUrl: `${env.publicApiUrl}/payments/notify`,
    expiresAt: o.expiresAt!,
  });
  return s.payUrl;
}

/** Nouvelle tentative après un refus, tant que la réservation dure. */
export async function retryPayment(o: OrderDoc) {
  if (o.status !== 'VALIDATED' || !o.expiresAt || o.expiresAt < new Date()) throw conflict('NOT_PAYABLE', 'Cette commande ne peut plus être payée');
  try { return await payUrlFor(o); } catch (e) {
    if (e instanceof GatewayUnavailable) throw new ApiError(503, 'GATEWAY_DOWN', 'Passerelle indisponible, réessayez plus tard');
    throw e;
  }
}

// ─── Paiement confirmé par la passerelle (notification ou rapprochement) ──────
export type PaidOutcome = 'ACCEPTED' | 'LATE_REACTIVATED' | 'LATE_REFUNDED' | 'IGNORED_STATUS';

export async function applyPaid(o: OrderDoc, txId: string, source: string): Promise<PaidOutcome> {
  const paidSet = { 'payment.status': 'PAID', 'payment.gatewayTxId': txId, 'payment.paidAt': new Date(), stockState: 'COMMITTED' };
  let paid = await transition(o._id, ['VALIDATED'], 'PAID', source, 'Paiement confirmé par la passerelle', paidSet);
  let outcome: PaidOutcome = 'ACCEPTED';

  if (!paid && (o.status === 'EXPIRED' || o.status === 'CANCELLED')) {
    // Règle du groupe pour un paiement tardif : réactiver si le stock existe encore, sinon rembourser.
    if (o.status === 'EXPIRED' && (await stock.reserve(lines(o))).ok) {
      paid = await transition(o._id, ['EXPIRED'], 'PAID', source, 'Paiement tardif : commande réactivée (stock disponible)', paidSet);
      if (!paid) await stock.release(lines(o));
      outcome = 'LATE_REACTIVATED';
    } else {
      let refunded = false;
      try { await gatewayClient.refund(txId, o.totalMillimes); refunded = true; } catch { /* repris au rapprochement */ }
      const pay = { 'payment.gatewayTxId': txId, 'payment.status': refunded ? 'REFUNDED' : 'REFUND_PENDING', 'payment.refundedMillimes': refunded ? o.totalMillimes : 0 };
      if (o.status === 'EXPIRED') await transition(o._id, ['EXPIRED'], 'REFUNDED', source, 'Paiement tardif sans stock : remboursement', pay);
      else await Order.updateOne({ _id: o._id }, { $set: pay, $push: { history: { to: 'CANCELLED', by: source, note: 'Paiement reçu après annulation : remboursement' } } });
      await mailCustomer(o, 'Paiement remboursé', `Votre paiement pour ${o.number} est arrivé après l'expiration de la commande et l'article n'est plus disponible. Il est remboursé (${fmt(o.totalMillimes)}).`);
      return 'LATE_REFUNDED';
    }
  }
  if (!paid) return 'IGNORED_STATUS';

  await stock.commit(lines(paid));
  const inv = await issueInvoice(paid);
  await Order.updateOne({ _id: paid._id }, { $set: { invoice: inv._id } });
  await mailCustomer(paid, 'Paiement confirmé', `Votre paiement de ${fmt(paid.totalMillimes)} pour ${paid.number} est confirmé. Facture ${inv.number}.`);
  return outcome;
}

export async function applyDeclined(o: OrderDoc, reason?: string) {
  await Order.updateOne({ _id: o._id, status: 'VALIDATED' }, { $set: { 'payment.status': 'FAILED', 'payment.lastError': reason ?? 'Carte refusée' }, $inc: { 'payment.attempts': 1 } });
}

// ─── Remboursement et avoir ───────────────────────────────────────────────────
async function refund(o: OrderDoc, amountMillimes: number) {
  if (!amountMillimes) return;
  if (o.paymentMethod === 'CASH_ON_DELIVERY') {
    // COD : remboursement en espèces par la boutique, tracé ici.
    const total = (o.payment?.refundedMillimes ?? 0) + amountMillimes;
    await Order.updateOne({ _id: o._id }, { $set: { 'payment.refundedMillimes': total, 'payment.status': total >= o.totalMillimes ? 'REFUNDED' : 'PARTIALLY_REFUNDED' } });
    return;
  }
  try {
    await gatewayClient.refund(o.payment!.gatewayTxId!, amountMillimes);
    const total = (o.payment?.refundedMillimes ?? 0) + amountMillimes;
    await Order.updateOne({ _id: o._id }, { $set: { 'payment.refundedMillimes': total, 'payment.status': total >= o.totalMillimes ? 'REFUNDED' : 'PARTIALLY_REFUNDED' }, $unset: { 'payment.pendingRefundMillimes': 1, 'payment.lastError': 1 } });
  } catch (e) {
    // Remboursement échoué : on garde la demande, le rapprochement réessaiera.
    await Order.updateOne({ _id: o._id }, { $set: { 'payment.status': 'REFUND_PENDING', 'payment.lastError': (e as Error).message, 'payment.pendingRefundMillimes': amountMillimes } });
    console.warn(`[paiement] remboursement en attente pour ${o.number} : ${(e as Error).message}`);
  }
}

async function creditAndRefund(o: OrderDoc, ls: ReturnType<typeof orderLines>, reason: string) {
  const cn = await issueCreditNote(o, ls, reason);
  if (cn) await Order.updateOne({ _id: o._id }, { $push: { creditNotes: cn._id } });
  const fresh = (await Order.findById(o._id)) as OrderDoc;
  await refund(fresh, cn?.totalMillimes ?? 0);
  return cn;
}

// ─── Actions sur une commande ─────────────────────────────────────────────────
async function cancelInternal(o: OrderDoc, by: string, reason: string) {
  const c = await mustTransition(o, ['TO_CONFIRM', 'VALIDATED', 'PAID', 'PREPARING'], 'CANCELLED', by, reason, { cancelReason: reason, stockState: 'RELEASED' });
  if (o.stockState === 'COMMITTED') {
    // Annulation après paiement : avoir total, remboursement, stock remis.
    await stock.restock(lines(o));
    await creditAndRefund(c, orderLines(c), `Annulation : ${reason}`);
  } else {
    await stock.release(lines(o));
  }
  await mailCustomer(c, 'Commande annulée', `Votre commande ${c.number} est annulée (${reason}).`);
  return c;
}

export async function cancel(o: OrderDoc, by: string, reason: string, asCustomer: boolean) {
  if (asCustomer && !['TO_CONFIRM', 'VALIDATED'].includes(o.status)) {
    throw conflict('INVALID_TRANSITION', 'Annulation possible seulement avant la préparation');
  }
  return cancelInternal(o, by, reason);
}

/** C3 : appel de confirmation COD. Au-delà de N appels sans réponse, la commande est annulée. */
export async function logCall(o: OrderDoc, by: string, result: 'CONFIRMED' | 'UNREACHABLE' | 'CANCELLED', note?: string) {
  if (o.status !== 'TO_CONFIRM') throw conflict('INVALID_TRANSITION', 'Appel possible seulement sur une commande à confirmer');
  const upd = await Order.findOneAndUpdate({ _id: o._id, status: 'TO_CONFIRM' }, { $push: { calls: { result, note, by, at: new Date() } } }, { returnDocument: 'after' }) as OrderDoc | null;
  if (!upd) throw conflict('INVALID_TRANSITION', 'La commande a changé de statut');
  if (result === 'CONFIRMED') return mustTransition(upd, ['TO_CONFIRM'], 'PREPARING', by, 'Client joint : commande confirmée');
  if (result === 'CANCELLED') return cancelInternal(upd, by, 'Annulée par le client au téléphone');
  const unreachable = upd.calls.filter(c => c.result === 'UNREACHABLE').length;
  if (unreachable >= rules.callsBeforeCancel) return cancelInternal(upd, by, `Client injoignable après ${unreachable} appels`);
  return upd;
}

export const prepare = (o: OrderDoc, by: string) => mustTransition(o, ['PAID'], 'PREPARING', by, 'Préparation du colis');
export async function ship(o: OrderDoc, by: string) {
  const s = await mustTransition(o, ['PREPARING'], 'SHIPPED', by, o.paymentMethod === 'CASH_ON_DELIVERY' ? `Remis au livreur, à encaisser : ${fmt(o.totalMillimes)}` : 'Remis au livreur');
  await mailCustomer(s, 'Commande expédiée', `Votre commande ${s.number} est chez le livreur.${s.paymentMethod === 'CASH_ON_DELIVERY' ? ` Montant à régler à la livraison : ${fmt(s.totalMillimes)}.` : ''}`);
  return s;
}

/** C6 : livraison. COD : encaissement saisi, stock décompté, facture émise ; un écart est noté sans toucher la facture. */
export async function deliver(o: OrderDoc, by: string, collectedMillimes?: number) {
  const isCod = o.paymentMethod === 'CASH_ON_DELIVERY';
  if (isCod && (collectedMillimes == null || !Number.isInteger(collectedMillimes) || collectedMillimes < 0)) {
    throw badRequest('COLLECTED_REQUIRED', 'Montant encaissé requis pour une livraison à la livraison');
  }
  const set: Record<string, unknown> = {};
  if (isCod) {
    const diff = collectedMillimes! - o.totalMillimes;
    Object.assign(set, { 'payment.status': 'PAID', 'payment.paidAt': new Date(), 'payment.collectedMillimes': collectedMillimes, 'payment.discrepancyMillimes': diff, stockState: 'COMMITTED' });
  }
  const note = isCod ? `Encaissé ${fmt(collectedMillimes!)}${collectedMillimes !== o.totalMillimes ? ` — ÉCART ${fmt(collectedMillimes! - o.totalMillimes)} à justifier` : ''}` : 'Livrée';
  const d = await mustTransition(o, ['SHIPPED'], 'DELIVERED', by, note, set);
  if (isCod) {
    await stock.commit(lines(d));
    const inv = await issueInvoice(d);
    await Order.updateOne({ _id: d._id }, { $set: { invoice: inv._id } });
  }
  await mailCustomer(d, 'Commande livrée', `Votre commande ${d.number} est livrée. Merci pour votre confiance !`);
  return d;
}

/** Retour complet : refus à la livraison (SHIPPED) ou retour après livraison (DELIVERED). */
export async function returnOrder(o: OrderDoc, by: string, intact: boolean, reason: string) {
  const r = await mustTransition(o, ['SHIPPED', 'DELIVERED'], 'RETURNED', by, reason, { stockState: 'RELEASED' });
  if (o.stockState === 'COMMITTED') {
    if (intact) await stock.restock(lines(o));
    if (r.invoice) await creditAndRefund(r, orderLines(r, true), `Retour : ${reason}`);
    else await refund(r, o.totalMillimes);
  } else {
    // COD refusé à la livraison : rien n'a été encaissé ni facturé ; la réservation est libérée.
    // (Un colis abîmé non décompté ne change rien au stock : il n'en était jamais sorti.)
    await stock.release(lines(o));
  }
  return r;
}

/** Retour partiel d'articles d'une commande livrée : avoir partiel et stock remis pour ces articles. */
export async function partialReturn(o: OrderDoc, by: string, items: { productId: string; quantity: number; intact: boolean }[], reason: string) {
  if (o.status !== 'DELIVERED') throw conflict('INVALID_TRANSITION', 'Retour partiel possible seulement sur une commande livrée');
  const creditLines = [];
  for (const it of items) {
    const line = o.items.find(i => String(i.product) === it.productId);
    if (!line) throw badRequest('BAD_PRODUCT', 'Article absent de la commande');
    const left = line.quantity - (line.returnedQty ?? 0);
    if (!Number.isInteger(it.quantity) || it.quantity < 1 || it.quantity > left) throw badRequest('BAD_QUANTITY', `Quantité retournable : ${left}`);
    const r = await Order.updateOne(
      { _id: o._id, status: 'DELIVERED', items: { $elemMatch: { product: line.product, returnedQty: line.returnedQty ?? 0 } } },
      { $inc: { 'items.$.returnedQty': it.quantity }, $push: { history: { to: 'DELIVERED', by, note: `Retour partiel : ${it.quantity} × ${line.sku}` } } },
    );
    if (!r.modifiedCount) throw conflict('CONCURRENT_UPDATE', 'Commande modifiée entre-temps, réessayez');
    if (it.intact) await stock.restock([{ product: line.product, quantity: it.quantity }]);
    creditLines.push({ label: line.title?.fr ?? '', sku: line.sku ?? undefined, quantity: it.quantity, unitTtcMillimes: line.unitMillimes, vatRate: line.vatRate });
  }
  const fresh = (await Order.findById(o._id)) as OrderDoc;
  await creditAndRefund(fresh, creditLines, `Retour partiel : ${reason}`);
  return Order.findById(o._id);
}

// ─── Tâches périodiques ───────────────────────────────────────────────────────
/** K2/T8 : à l'échéance, une commande carte non payée expire et libère son stock. */
export async function expireOverdue() {
  const due = await Order.find({ status: 'VALIDATED', expiresAt: { $lt: new Date() } });
  let n = 0;
  for (const o of due as OrderDoc[]) {
    const e = await transition(o._id, ['VALIDATED'], 'EXPIRED', 'système', 'Délai de paiement dépassé : stock libéré', { stockState: 'RELEASED' });
    if (e) { await stock.release(lines(o)); n++; }
  }
  return n;
}

/**
 * K8/T12 : rapprochement. Pour les commandes carte non payées, on interroge la passerelle ;
 * un paiement réussi qu'aucune notification n'a signalé est alors appliqué. Les remboursements en attente sont relancés.
 */
export async function reconcile() {
  const report = { checked: 0, recovered: [] as string[], refundsRetried: 0, gatewayDown: false, expired: 0 };
  const since = new Date(Date.now() - 7 * 86400_000);
  const candidates = await Order.find({ paymentMethod: 'CARD', status: { $in: ['VALIDATED', 'EXPIRED'] }, createdAt: { $gt: since } });
  try {
    for (const o of candidates as OrderDoc[]) {
      report.checked++;
      const ok = (await gatewayClient.transactionsFor(o.number)).find(t => t.status === 'SUCCEEDED');
      if (ok) {
        const out = await applyPaid(o, ok._id as string, 'rapprochement');
        const { PaymentEvent } = await import('../models/paymentEvent.model');
        await PaymentEvent.create({ eventId: `recon_${ok._id}`, orderNumber: o.number, type: 'reconciliation', amountMillimes: ok.amountMillimes, currency: ok.currency, gatewayTxId: ok._id, outcome: 'RECONCILED', detail: out, source: 'RECONCILIATION' }).catch(() => undefined);
        report.recovered.push(`${o.number} (${out})`);
      }
    }
    for (const o of (await Order.find({ 'payment.status': 'REFUND_PENDING' })) as OrderDoc[]) {
      const amount = o.payment?.pendingRefundMillimes ?? o.totalMillimes - (o.payment?.refundedMillimes ?? 0);
      await refund(o, amount);
      report.refundsRetried++;
    }
  } catch (e) {
    if (e instanceof GatewayUnavailable) report.gatewayDown = true; else throw e;
  }
  report.expired = await expireOverdue();
  return report;
}

export async function findOrder(id: string) {
  if (!Types.ObjectId.isValid(id)) throw notFound('Commande');
  const o = await Order.findById(id);
  if (!o) throw notFound('Commande');
  return o as OrderDoc;
}
