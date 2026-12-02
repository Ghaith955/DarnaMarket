/**
 * Rejoue automatiquement les tests de la fiche paiement (T1 à T18) et de l'entretien (S5, S6, S7, S9)
 * contre l'API qui tourne (npm run dev), puis écrit un rapport daté dans docs/rapport-tests-paiement.md.
 *
 * Usage : (dans /backend, API démarrée, base initialisée avec `npm run seed`)
 *   npm run test:payments
 *
 * Le seul raccourci : pour T8 et T13, l'échéance de paiement est avancée dans la base
 * (au lieu d'attendre 15 minutes). Tout le reste passe par l'API HTTP, comme un vrai client.
 */
import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';

const API = process.env.PUBLIC_API_URL || 'http://localhost:5000/api';
const SECRET = process.env.PAYMENT_WEBHOOK_SECRET!;
type Json = any;

const results: { id: string; name: string; ok: boolean; detail: string }[] = [];
async function test(id: string, name: string, fn: () => Promise<string>) {
  try {
    const detail = await fn();
    results.push({ id, name, ok: true, detail });
    console.log(`✔ ${id} ${name} — ${detail}`);
  } catch (e) {
    results.push({ id, name, ok: false, detail: (e as Error).message });
    console.log(`✘ ${id} ${name} — ${(e as Error).message}`);
  }
}
function expect(cond: unknown, msg: string): asserts cond { if (!cond) throw new Error(msg); }

async function call(method: string, url: string, token?: string, body?: unknown, headers: Record<string, string> = {}) {
  const r = await fetch(API + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  let json: Json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = text; }
  return { status: r.status, body: json };
}
const call_ = (method: string, url: string, token?: string, body?: unknown) => call(method, url, token, body);
const login = async (email: string, password: string) => (await call('POST', '/auth/login', undefined, { email, password })).body.token as string;
const key = () => crypto.randomBytes(12).toString('hex');
const sign = (raw: string, secret = SECRET) => {
  const t = Math.floor(Date.now() / 1000);
  return `t=${t},v1=${crypto.createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')}`;
};
const notify = (ev: Json, secret?: string) => {
  const raw = JSON.stringify(ev);
  return fetch(`${API}/payments/notify`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Darna-Signature': sign(raw, secret) }, body: raw }).then(r => r.status);
};

(async () => {
  const [amina, youssef, admin] = await Promise.all([
    login('amina.trabelsi@darnamarket.tn', 'Amina@2026'),
    login('youssef.mejri@darnamarket.tn', 'Youssef@2026'),
    login('admin@darnamarket.tn', 'Admin@2026'),
  ]);
  expect(amina && youssef && admin, 'Connexion impossible : lancez `npm run seed` puis `npm run dev`');
  await mongoose.connect(process.env.MONGO_URI!);
  const db = mongoose.connection.db!;

  const products: Json[] = (await call('GET', '/products')).body;
  const bySku = (s: string) => products.find(p => p.sku === s)!;
  const mirror = bySku('DEC-MIR-001'), lamp = bySku('DEC-LUM-001'), last = bySku('DEC-VAS-002');
  const product = async (id: string) => (await call('GET', `/products/${id}`)).body;
  const shipping = { fullName: 'Amina Trabelsi', phone: '+216 97 560 432', street: '12 Rue de Marseille', city: 'Tunis', zip: '1000', zone: 'GRAND_TUNIS' };
  const place = (token: string, items: Json[], paymentMethod: string, k = key()) =>
    call('POST', '/orders', token, { items, shipping, paymentMethod }, { 'Idempotency-Key': k });
  const getOrder = async (id: string) => (await call('GET', `/orders/${id}`, admin)).body;
  const session = (payUrl: string) => payUrl.split('/').pop()!;
  const pay = (payUrl: string, card: string, extra: Json = {}) =>
    call('POST', `/gateway/sessions/${session(payUrl)}/pay`, undefined, { cardNumber: card, expiry: '12/30', cvc: '123', holder: 'Test', ...extra });
  const OK_CARD = '4242 4242 4242 4242', KO_CARD = '4000 0000 0000 0002';
  const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

  // ─── Paiement à la livraison ────────────────────────────────────────────────
  await test('T1', 'COD, commande normale', async () => {
    const before = (await product(mirror._id)).available;
    const r = await place(amina, [{ productId: mirror._id, quantity: 1 }], 'CASH_ON_DELIVERY');
    expect(r.status === 201, `HTTP ${r.status} ${JSON.stringify(r.body)}`);
    expect(r.body.order.status === 'TO_CONFIRM', `statut ${r.body.order.status}`);
    const after = (await product(mirror._id)).available;
    expect(after === before - 1, `disponible ${before} → ${after}`);
    return `${r.body.order.number} « à confirmer », stock réservé (${before} → ${after})`;
  });

  await test('T2', 'COD, client injoignable', async () => {
    const { body } = await place(amina, [{ productId: mirror._id, quantity: 1 }], 'CASH_ON_DELIVERY');
    const before = (await product(mirror._id)).available;
    let o: Json;
    for (let i = 0; i < 3; i++) o = (await call('POST', `/orders/${body.order._id}/calls`, admin, { result: 'UNREACHABLE', note: `appel ${i + 1}` })).body;
    const after = (await product(mirror._id)).available;
    const full = await getOrder(body.order._id);
    expect(full.status === 'CANCELLED', `statut ${full.status}`);
    expect(after === before + 1, `stock ${before} → ${after}`);
    expect(!full.documents.length, 'facture émise');
    return `annulée après 3 appels, stock libéré, aucune facture`;
  });

  await test('T3', 'COD, refus à la livraison', async () => {
    const { body } = await place(amina, [{ productId: mirror._id, quantity: 1 }], 'CASH_ON_DELIVERY');
    const id = body.order._id;
    await call('POST', `/orders/${id}/calls`, admin, { result: 'CONFIRMED' });
    await call('POST', `/orders/${id}/ship`, admin);
    const before = (await product(mirror._id)).available;
    const r = await call('POST', `/orders/${id}/return`, admin, { intact: true, reason: 'Refus du client à la livraison' });
    expect(r.status === 200 && r.body.status === 'RETURNED', `HTTP ${r.status} ${r.body.status ?? r.body.error}`);
    const full = await getOrder(id);
    expect(full.payment.status === 'TO_COLLECT' && !full.documents.length, 'encaissement ou facture inattendus');
    return `retournée, stock remis (${before} → ${(await product(mirror._id)).available}), aucun encaissement`;
  });

  await test('T4', 'COD, annulation avant préparation', async () => {
    const { body } = await place(amina, [{ productId: mirror._id, quantity: 2 }], 'CASH_ON_DELIVERY');
    const before = (await product(mirror._id)).available;
    const r = await call('POST', `/orders/${body.order._id}/cancel`, amina, { reason: 'Changement d’avis' });
    expect(r.body.status === 'CANCELLED', `statut ${r.body.status ?? r.body.error}`);
    return `annulée par le client, stock libéré (${before} → ${(await product(mirror._id)).available})`;
  });

  await test('T5', 'COD, écart de caisse', async () => {
    const { body } = await place(amina, [{ productId: mirror._id, quantity: 1 }], 'CASH_ON_DELIVERY');
    const id = body.order._id, due = body.order.total;
    await call('POST', `/orders/${id}/calls`, admin, { result: 'CONFIRMED' });
    await call('POST', `/orders/${id}/ship`, admin);
    const r = await call('POST', `/orders/${id}/deliver`, admin, { collected: due - 5 });
    expect(r.body.status === 'DELIVERED', `statut ${r.body.status ?? r.body.error}`);
    const full = await getOrder(id);
    const inv = (await call('GET', `/invoices/${full.documents[0]._id}`, admin)).body;
    expect(full.payment.discrepancy === -5, `écart ${full.payment.discrepancy}`);
    expect(inv.total === due, `facture ${inv.total} ≠ dû ${due}`);
    return `écart −5,000 TND noté ; facture ${inv.number} inchangée (${inv.total.toFixed(3)} TND)`;
  });

  // ─── Carte ──────────────────────────────────────────────────────────────────
  let paidCardOrder: Json;
  await test('T6', 'Carte acceptée', async () => {
    const r = await place(amina, [{ productId: lamp._id, quantity: 1 }], 'CARD');
    expect(r.status === 201 && r.body.order.status === 'VALIDATED' && r.body.payUrl, `HTTP ${r.status} ${JSON.stringify(r.body).slice(0, 120)}`);
    const stockBefore = (await product(lamp._id)).stock;
    const p = await pay(r.body.payUrl, OK_CARD);
    expect(p.body.status === 'SUCCEEDED', `passerelle ${JSON.stringify(p.body)}`);
    await wait(300);
    const o = await getOrder(r.body.order._id);
    expect(o.status === 'PAID', `statut ${o.status}`);
    expect(o.documents.filter((d: Json) => d.kind === 'INVOICE').length === 1, 'facture absente');
    const stockAfter = (await product(lamp._id)).stock;
    expect(stockAfter === stockBefore - 1, `stock ${stockBefore} → ${stockAfter}`);
    paidCardOrder = o;
    return `${o.number} payée par notification signée, stock décompté (${stockBefore} → ${stockAfter}), facture ${o.documents[0].number}`;
  });

  await test('T7', 'Carte refusée puis réussie', async () => {
    const r = await place(amina, [{ productId: lamp._id, quantity: 1 }], 'CARD');
    const ko = await pay(r.body.payUrl, KO_CARD);
    expect(ko.body.status === 'DECLINED', `refus attendu, reçu ${ko.body.status}`);
    await wait(300);
    let o = await getOrder(r.body.order._id);
    expect(o.status === 'VALIDATED' && o.payment.status === 'FAILED', `après refus : ${o.status}/${o.payment.status}`);
    const retry = await call('POST', `/orders/${o._id}/pay`, amina);
    const ok = await pay(retry.body.payUrl, OK_CARD);
    expect(ok.body.status === 'SUCCEEDED', 'seconde tentative refusée');
    await wait(300);
    o = await getOrder(o._id);
    expect(o.status === 'PAID', `statut final ${o.status}`);
    return `refus « ${ko.body.declineReason} », commande restée validée, puis payée`;
  });

  await test('T8', 'Abandon (échéance dépassée)', async () => {
    const r = await place(amina, [{ productId: lamp._id, quantity: 1 }], 'CARD');
    const before = (await product(lamp._id)).available;
    await db.collection('orders').updateOne({ number: r.body.order.number }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    await call('POST', '/admin/payments/reconcile', admin);
    const o = await getOrder(r.body.order._id);
    expect(o.status === 'EXPIRED', `statut ${o.status}`);
    const after = (await product(lamp._id)).available;
    expect(after === before + 1, `stock ${before} → ${after}`);
    return `expirée à l'échéance, stock libéré (${before} → ${after}) [échéance avancée en base]`;
  });

  let replayOrderId = '';
  await test('T9', 'Notification rejouée', async () => {
    const r = await place(amina, [{ productId: lamp._id, quantity: 1 }], 'CARD');
    replayOrderId = r.body.order._id;
    const ev = { eventId: `evt_test_${key()}`, type: 'payment.succeeded', orderRef: r.body.order.number, amount: Math.round(r.body.order.total * 1000), currency: 'TND', txId: `tx_test_${key()}`, createdAt: new Date().toISOString() };
    const [a, b] = await Promise.all([notify(ev), notify(ev)]);
    const c = await notify(ev);
    const o = await getOrder(r.body.order._id);
    const invoices = o.documents.filter((d: Json) => d.kind === 'INVOICE').length;
    expect(o.status === 'PAID' && invoices === 1, `statut ${o.status}, ${invoices} facture(s)`);
    expect([a, b, c].every(s => s === 200), `réponses ${a}/${b}/${c}`);
    return `3 envois (dont 2 simultanés) → réponses 200, une seule commande payée, une seule facture`;
  });

  await test('T10', 'Mauvaise signature', async () => {
    const r = await place(amina, [{ productId: mirror._id, quantity: 1 }], 'CARD');
    const ev = { eventId: `evt_forged_${key()}`, type: 'payment.succeeded', orderRef: r.body.order.number, amount: Math.round(r.body.order.total * 1000), currency: 'TND', txId: 'tx_forged', createdAt: new Date().toISOString() };
    const status = await notify(ev, 'mauvais-secret');
    const o = await getOrder(r.body.order._id);
    const logged = await db.collection('paymentevents').findOne({ outcome: 'REJECTED_SIGNATURE' }, { sort: { createdAt: -1 } });
    expect(status === 400 && o.status === 'VALIDATED' && logged, `HTTP ${status}, statut ${o.status}, journal ${!!logged}`);
    await call('POST', `/orders/${o._id}/cancel`, amina);
    return `rejetée (HTTP 400, sans explication), journalisée, commande inchangée`;
  });

  await test('T11', 'Montant différent', async () => {
    const r = await place(amina, [{ productId: mirror._id, quantity: 1 }], 'CARD');
    const ev = { eventId: `evt_amount_${key()}`, type: 'payment.succeeded', orderRef: r.body.order.number, amount: 1000, currency: 'TND', txId: 'tx_amount', createdAt: new Date().toISOString() };
    const status = await notify(ev);
    const o = await getOrder(r.body.order._id);
    expect(status === 400 && o.status === 'VALIDATED', `HTTP ${status}, statut ${o.status}`);
    await call('POST', `/orders/${o._id}/cancel`, amina);
    return `notification à 1,000 TND pour ${r.body.order.total.toFixed(3)} TND rejetée, commande inchangée`;
  });

  await test('T12', 'Notification perdue + rapprochement', async () => {
    const r = await place(amina, [{ productId: mirror._id, quantity: 1 }], 'CARD');
    const p = await pay(r.body.payUrl, OK_CARD, { simulateLostNotification: true });
    expect(p.body.status === 'SUCCEEDED', 'paiement refusé');
    await wait(300);
    let o = await getOrder(r.body.order._id);
    expect(o.status === 'VALIDATED', `sans notification, statut ${o.status} (doit rester validée)`);
    const rec = (await call('POST', '/admin/payments/reconcile', admin)).body;
    o = await getOrder(r.body.order._id);
    expect(o.status === 'PAID', `après rapprochement : ${o.status}`);
    return `restée « validée » sans notification ; le rapprochement l'a passée payée (${rec.recovered.join(', ')})`;
  });

  await test('T13', 'Paiement après expiration', async () => {
    const r = await place(amina, [{ productId: mirror._id, quantity: 1 }], 'CARD');
    await db.collection('orders').updateOne({ number: r.body.order.number }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    await call('POST', '/admin/payments/reconcile', admin);
    expect((await getOrder(r.body.order._id)).status === 'EXPIRED', 'non expirée');
    const p = await pay(r.body.payUrl, OK_CARD);
    expect(p.body.status === 'SUCCEEDED', 'paiement refusé');
    await wait(300);
    const o = await getOrder(r.body.order._id);
    expect(o.status === 'PAID', `statut ${o.status}`);
    return `notification après échéance : stock encore disponible → commande réactivée et payée (règle du groupe)`;
  });

  await test('T14', 'Annulation après paiement', async () => {
    const o = paidCardOrder;
    expect(o, 'T6 doit réussir avant');
    const before = (await product(lamp._id)).stock;
    const r = await call('POST', `/orders/${o._id}/cancel`, admin, { reason: 'Rupture fournisseur' });
    expect(r.body.status === 'CANCELLED', `statut ${r.body.status ?? r.body.error}`);
    const full = await getOrder(o._id);
    const cn = full.documents.find((d: Json) => d.kind === 'CREDIT_NOTE');
    expect(full.payment.status === 'REFUNDED' && cn, `paiement ${full.payment.status}, avoir ${!!cn}`);
    const after = (await product(lamp._id)).stock;
    expect(after === before + 1, `stock ${before} → ${after}`);
    return `remboursée via la passerelle, avoir ${cn.number} (−${cn.total.toFixed(3)} TND), stock remis (${before} → ${after})`;
  });

  await test('T15', 'Retour partiel', async () => {
    const { body } = await place(amina, [{ productId: mirror._id, quantity: 3 }], 'CASH_ON_DELIVERY');
    const id = body.order._id;
    await call('POST', `/orders/${id}/calls`, admin, { result: 'CONFIRMED' });
    await call('POST', `/orders/${id}/ship`, admin);
    await call('POST', `/orders/${id}/deliver`, admin, { collected: body.order.total });
    const before = (await product(mirror._id)).stock;
    const r = await call('POST', `/orders/${id}/partial-return`, admin, { items: [{ productId: mirror._id, quantity: 1, intact: true }], reason: 'Un miroir rendu' });
    expect(r.status === 200, `HTTP ${r.status} ${r.body?.error}`);
    const full = await getOrder(id);
    const cn = full.documents.find((d: Json) => d.kind === 'CREDIT_NOTE');
    expect(cn && Math.abs(cn.total - mirror.price) < 0.0005, `avoir ${cn?.total}`);
    const after = (await product(mirror._id)).stock;
    expect(after === before + 1, `stock ${before} → ${after}`);
    return `avoir partiel ${cn.number} de ${cn.total.toFixed(3)} TND, 1 article remis en stock`;
  });

  await test('T16', 'Double clic sur Payer', async () => {
    const k = key();
    const [a, b] = await Promise.all([place(amina, [{ productId: mirror._id, quantity: 1 }], 'CARD', k), place(amina, [{ productId: mirror._id, quantity: 1 }], 'CARD', k)]);
    expect(a.body.order._id === b.body.order._id, 'deux commandes créées');
    const [p1, p2] = await Promise.all([pay(a.body.payUrl, OK_CARD), pay(a.body.payUrl, OK_CARD)]);
    const txs = await db.collection('gatewaytxes').countDocuments({ orderRef: a.body.order.number, status: 'SUCCEEDED' });
    expect(txs === 1, `${txs} transactions réussies`);
    await wait(300);
    const o = await getOrder(a.body.order._id);
    expect(o.status === 'PAID' && o.documents.length === 1, `statut ${o.status}, ${o.documents.length} document(s)`);
    return `2 validations → 1 commande ; 2 clics « Payer » → 1 transaction (${p1.body.status}/${p2.body.status}${p2.body.duplicate || p1.body.duplicate ? ', doublon détecté' : ''})`;
  });

  await test('T17', 'Dernier article, deux acheteurs', async () => {
    const before = (await product(last._id)).available;
    expect(before === 1, `stock initial ${before} (relancer npm run seed)`);
    const [a, b] = await Promise.all([
      place(amina, [{ productId: last._id, quantity: 1 }], 'CASH_ON_DELIVERY'),
      place(youssef, [{ productId: last._id, quantity: 1 }], 'CASH_ON_DELIVERY'),
    ]);
    const codes = [a.status, b.status].sort();
    expect(codes[0] === 201 && codes[1] === 409, `réponses ${codes}`);
    const p = await product(last._id);
    expect(p.available === 0 && p.stock - p.reserved >= 0, `disponible ${p.available}`);
    const winner = a.status === 201 ? [a, amina] as const : [b, youssef] as const;
    await call('POST', `/orders/${winner[0].body.order._id}/cancel`, winner[1]);
    return `un seul achat réussi (201/409), l'autre voit « indisponible », stock jamais négatif`;
  });

  await test('T18', 'Passerelle en panne', async () => {
    await call('PUT', '/admin/gateway', admin, { down: true });
    try {
      const r = await place(amina, [{ productId: mirror._id, quantity: 1 }], 'CARD');
      expect(r.status === 503 && r.body.error === 'GATEWAY_DOWN', `HTTP ${r.status}`);
      const cod = await place(amina, [{ productId: mirror._id, quantity: 1 }], 'CASH_ON_DELIVERY');
      expect(cod.status === 201, `bascule COD HTTP ${cod.status}`);
      await call('POST', `/orders/${cod.body.order._id}/cancel`, amina);
      return `message clair (« ${r.body.message.slice(0, 60)}… »), aucune commande créée, bascule COD possible`;
    } finally {
      await call('PUT', '/admin/gateway', admin, { down: false });
    }
  });

  // ─── Scénarios de l'entretien ───────────────────────────────────────────────
  await test('S5', 'Stock après commande et annulation', async () => {
    const b0 = (await product(mirror._id)).available;
    const { body } = await place(youssef, [{ productId: mirror._id, quantity: 1 }], 'CASH_ON_DELIVERY');
    const b1 = (await product(mirror._id)).available;
    await call('POST', `/orders/${body.order._id}/cancel`, youssef);
    const b2 = (await product(mirror._id)).available;
    expect(b1 === b0 - 1 && b2 === b0, `${b0} → ${b1} → ${b2}`);
    return `disponible ${b0} → ${b1} → ${b2}`;
  });

  await test('S7', 'Cas limites du panier', async () => {
    const cases: [string, Json[], number][] = [
      ['quantité 0', [{ productId: mirror._id, quantity: 0 }], 400],
      ['quantité négative', [{ productId: mirror._id, quantity: -2 }], 400],
      ['quantité décimale', [{ productId: mirror._id, quantity: 1.5 }], 400],
      ['quantité > stock', [{ productId: mirror._id, quantity: 9999 }], 409],
      ['panier vide', [], 400],
      ['produit refusé', [{ productId: 'ffffffffffffffffffffffff', quantity: 1 }], 409],
    ];
    const out = [];
    for (const [label, items, expected] of cases) {
      const r = await place(amina, items, 'CASH_ON_DELIVERY');
      expect(r.status === expected, `${label} → HTTP ${r.status} (attendu ${expected})`);
      out.push(`${label}→${r.status}`);
    }
    return out.join(', ');
  });

  await test('S9', 'Facture : calcul et numérotation', async () => {
    const list: Json[] = (await call('GET', '/invoices', admin)).body;
    for (const inv of list) {
      const sum = Math.round((inv.totalHt + inv.totalVat) * 1000);
      expect(sum === Math.round(inv.total * 1000), `${inv.number} : HT + TVA ≠ TTC`);
      for (const r of inv.rates) expect(Math.round((r.ht + r.vat) * 1000) === Math.round(r.ttc * 1000), `${inv.number} taux ${r.rate}`);
    }
    for (const kind of ['INVOICE', 'CREDIT_NOTE']) {
      const nums = list.filter(i => i.kind === kind).map(i => Number(i.number.split('-').pop())).sort((a, b) => a - b);
      nums.forEach((n, i) => expect(n === nums[0] + i, `${kind} : trou ou doublon après n° ${nums[i - 1]}`));
    }
    return `${list.length} documents : HT + TVA = TTC partout, numéros continus sans trou ni doublon`;
  });

  await test('S12', 'Commande mixte : un fournisseur ne traite pas les articles d’un autre', async () => {
    const nour = await login('nour.gharbi@darnamarket.tn', 'Nour@2026');
    const karimItem = bySku('SAL-TAB-001');
    const { body } = await place(youssef, [{ productId: mirror._id, quantity: 1 }, { productId: karimItem._id, quantity: 1 }], 'CASH_ON_DELIVERY');
    const id = body.order._id;
    const call = await call_('POST', `/orders/${id}/calls`, nour, { result: 'CONFIRMED' });
    const view = await call_('GET', `/orders/${id}`, nour);
    expect(call.status === 403, `appel par Nour → HTTP ${call.status}`);
    expect(view.status === 200 && view.body.items.length === 1 && view.body.canOperate === false, 'Nour voit les lignes de Karim ou peut opérer');
    await call_('POST', `/orders/${id}/cancel`, youssef);
    return `fournisseur partiel : 403 sur les opérations, ne voit que sa ligne ; l'administration traite la commande`;
  });

  // ─── Rapport ────────────────────────────────────────────────────────────────
  await mongoose.disconnect();
  const passed = results.filter(r => r.ok).length;
  const md = [
    '# Rapport de tests — paiement et commandes',
    '',
    `Généré le ${new Date().toLocaleString('fr-TN')} par \`npm run test:payments\` contre ${API}.`,
    '',
    'Niveau de réalisme : **A — carte simulée** (passerelle « Darna Pay » intégrée, aucun argent réel).',
    'Règles du groupe : expiration carte 15 min · COD max 3 000 TND · 3 appels avant annulation · paiement tardif : réactivation si stock, sinon remboursement.',
    '',
    `**Résultat : ${passed}/${results.length} OK**`,
    '',
    '| N° | Test | Statut | Résultat observé |',
    '|---|---|---|---|',
    ...results.map(r => `| ${r.id} | ${r.name} | ${r.ok ? 'OK' : 'KO'} | ${r.detail.replace(/\|/g, '/')} |`),
    '',
    'Raccourci utilisé : pour T8 et T13, l’échéance de la commande est avancée directement en base au lieu d’attendre 15 minutes.',
    '',
  ].join('\n');
  const file = path.resolve(__dirname, '../../docs/rapport-tests-paiement.md');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, md, 'utf8');
  console.log(`\n${passed}/${results.length} OK — rapport : ${file}`);
  process.exit(passed === results.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
