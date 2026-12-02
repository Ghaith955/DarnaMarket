import crypto from 'crypto';
import { z } from 'zod';
import { env } from '../config/env';
import { Order, OrderDoc } from '../models/order.model';
import { PaymentEvent } from '../models/paymentEvent.model';
import { applyDeclined, applyPaid } from './order.service';

const TOLERANCE_S = 300;

/** Signature « t=<horodatage>,v1=<hmac hex> », HMAC-SHA256 de « t.corps_brut », comparée en temps constant. */
export function verifySignature(rawBody: string, header: string | undefined, secret = env.webhookSecret) {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(',').map(p => p.split('=') as [string, string]));
  const t = Number(parts.t);
  if (!parts.v1 || !Number.isFinite(t) || Math.abs(Date.now() / 1000 - t) > TOLERANCE_S) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${rawBody}`).digest();
  let given: Buffer;
  try { given = Buffer.from(parts.v1, 'hex'); } catch { return false; }
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

const eventSchema = z.object({
  eventId: z.string().min(4).max(100),
  type: z.enum(['payment.succeeded', 'payment.failed']),
  orderRef: z.string().max(40),
  amount: z.number().int().nonnegative(),
  currency: z.string().length(3),
  txId: z.string().max(100),
  createdAt: z.string(),
});

type Outcome = 'ACCEPTED' | 'DECLINED_RECORDED' | 'DUPLICATE' | 'REJECTED_SIGNATURE' | 'REJECTED_AMOUNT' | 'REJECTED_UNKNOWN_ORDER' | 'REJECTED_PAYLOAD' | 'IGNORED_STATUS' | 'LATE_REACTIVATED' | 'LATE_REFUNDED';
export type NotifyResult = { status: number; body: Record<string, unknown> };

/**
 * Traitement d'une notification (webhook) de la passerelle. Contrôles dans l'ordre :
 * signature → format → doublon → commande → montant et devise → statut actuel.
 * L'appelant ne reçoit jamais la raison précise d'un rejet ; elle est journalisée.
 */
export async function handleNotification(rawBody: string, signature: string | undefined): Promise<NotifyResult> {
  const log = (outcome: Outcome, extra: Record<string, unknown> = {}) =>
    PaymentEvent.create({ eventId: (extra.eventId as string) ?? 'inconnu', outcome, ...extra }).catch(e => console.error('[paiement] journal', e.message));

  if (!verifySignature(rawBody, signature)) {
    await log('REJECTED_SIGNATURE', { detail: 'Signature absente, invalide ou expirée' });
    console.warn('[paiement] notification rejetée : signature invalide');
    return { status: 400, body: { received: false } };
  }

  let ev: z.infer<typeof eventSchema>;
  try { ev = eventSchema.parse(JSON.parse(rawBody)); } catch {
    await log('REJECTED_PAYLOAD', { detail: 'Corps illisible' });
    return { status: 400, body: { received: false } };
  }
  const base = { eventId: ev.eventId, orderNumber: ev.orderRef, type: ev.type, amountMillimes: ev.amount, currency: ev.currency, gatewayTxId: ev.txId };

  // Réserver l'identifiant d'événement de façon atomique (index unique) : un rejeu est détecté même s'il arrive en même temps.
  let claim;
  try {
    claim = await PaymentEvent.create({ ...base, outcome: 'IGNORED_STATUS', detail: 'en cours' });
  } catch (e) {
    if ((e as { code?: number }).code === 11000) {
      await log('DUPLICATE', { ...base, detail: 'Événement déjà traité : ignoré' });
      return { status: 200, body: { received: true, duplicate: true } };
    }
    throw e;
  }
  const finish = (outcome: Outcome, detail?: string) => PaymentEvent.updateOne({ _id: claim._id }, { $set: { outcome, detail } });

  const order = (await Order.findOne({ number: ev.orderRef })) as OrderDoc | null;
  if (!order) {
    await PaymentEvent.deleteOne({ _id: claim._id });
    await log('REJECTED_UNKNOWN_ORDER', { ...base, detail: 'Référence inconnue' });
    return { status: 400, body: { received: false } };
  }
  if (ev.amount !== order.totalMillimes || ev.currency !== order.currency) {
    await PaymentEvent.deleteOne({ _id: claim._id });
    await log('REJECTED_AMOUNT', { ...base, detail: `Attendu ${order.totalMillimes} ${order.currency}, reçu ${ev.amount} ${ev.currency}` });
    console.warn(`[paiement] ALERTE montant/devise différent pour ${order.number}`);
    return { status: 400, body: { received: false } };
  }

  if (ev.type === 'payment.failed') {
    await applyDeclined(order);
    await finish('DECLINED_RECORDED', `Statut ${order.status}`);
    return { status: 200, body: { received: true } };
  }
  const out = await applyPaid(order, ev.txId, 'passerelle');
  await finish(out, `Statut avant : ${order.status}`);
  return { status: 200, body: { received: true } };
}
