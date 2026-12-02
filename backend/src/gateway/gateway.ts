/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  « Darna Pay » : PASSERELLE DE PAIEMENT SIMULÉE (niveau A de la fiche paiement)
 * ─────────────────────────────────────────────────────────────────────────────
 * Ce module joue le rôle d'un prestataire externe (Konnect, ClicToPay…). Il est volontairement isolé :
 *  - la boutique ne voit jamais le numéro de carte : seule la page hébergée de la passerelle le reçoit,
 *    et la passerelle n'en garde que les 4 derniers chiffres ;
 *  - la passerelle prévient la boutique par une notification HTTP signée (HMAC-SHA256) ;
 *  - la boutique peut interroger la passerelle (rapprochement) et demander un remboursement.
 * Aucun argent réel. Cartes d'essai : 4242 4242 4242 4242 (acceptée), 4000 0000 0000 0002 (refusée).
 */
import crypto from 'crypto';
import { Router } from 'express';
import { Schema, model } from 'mongoose';
import { z } from 'zod';
import { env } from '../config/env';
import { rateLimit } from '../middlewares/rateLimit';

const sessionSchema = new Schema({
  _id: String,
  orderRef: { type: String, required: true, index: true },
  amountMillimes: Number,
  currency: String,
  merchant: String,
  returnUrl: String,
  notifyUrl: String,
  expiresAt: Date,
}, { timestamps: true });

const txSchema = new Schema({
  _id: String,
  session: String,
  orderRef: { type: String, index: true },
  amountMillimes: Number,
  refundedMillimes: { type: Number, default: 0 },
  currency: String,
  status: { type: String, enum: ['SUCCEEDED', 'DECLINED'] },
  cardLast4: String,
  declineReason: String,
  notified: { type: Boolean, default: false },
}, { timestamps: true });

/** Au plus un paiement réussi par session, garanti par la base (deux clics simultanés compris). */
txSchema.index({ session: 1 }, { unique: true, partialFilterExpression: { status: 'SUCCEEDED' } });

const GatewaySession = model('GatewaySession', sessionSchema);
const GatewayTx = model('GatewayTx', txSchema);

/** Interrupteur de panne (test T18). En mémoire : revient à « en ligne » au redémarrage. */
const state = { down: false };
export const gatewayState = {
  isDown: () => state.down,
  setDown: (v: boolean) => { state.down = v; },
};

export class GatewayUnavailable extends Error { constructor() { super('GATEWAY_DOWN'); } }
const ensureUp = () => { if (state.down) throw new GatewayUnavailable(); };
const id = (p: string) => `${p}_${crypto.randomBytes(9).toString('base64url')}`;

// ─── Notification signée vers la boutique ─────────────────────────────────────
export function sign(rawBody: string, secret = env.webhookSecret, t = Math.floor(Date.now() / 1000)) {
  const v1 = crypto.createHmac('sha256', secret).update(`${t}.${rawBody}`).digest('hex');
  return `t=${t},v1=${v1}`;
}

export interface GatewayEvent {
  eventId: string; type: 'payment.succeeded' | 'payment.failed';
  orderRef: string; amount: number; currency: string; txId: string; createdAt: string;
}

async function notify(notifyUrl: string, ev: GatewayEvent) {
  const body = JSON.stringify(ev);
  try {
    const r = await fetch(notifyUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Darna-Signature': sign(body) },
      body,
      signal: AbortSignal.timeout(5000),
    });
    return r.ok;
  } catch {
    return false;
  }
}

// ─── API « serveur à serveur » utilisée par la boutique ───────────────────────
export const gatewayClient = {
  async createSession(p: { orderRef: string; amountMillimes: number; currency: string; returnUrl: string; notifyUrl: string; expiresAt: Date }) {
    ensureUp();
    const s = await GatewaySession.create({ _id: id('cs'), merchant: 'Darna Market', ...p });
    return { sessionId: s._id, payUrl: `/pay/${s._id}` };
  },
  /** Rapprochement : transactions connues de la passerelle pour une commande. */
  async transactionsFor(orderRef: string) {
    ensureUp();
    return GatewayTx.find({ orderRef }).lean();
  },
  async refund(txId: string, amountMillimes: number) {
    ensureUp();
    const tx = await GatewayTx.findOneAndUpdate(
      { _id: txId, status: 'SUCCEEDED', $expr: { $lte: [{ $add: ['$refundedMillimes', amountMillimes] }, '$amountMillimes'] } },
      { $inc: { refundedMillimes: amountMillimes } },
      { returnDocument: 'after' },
    );
    if (!tx) throw new Error('REFUND_REFUSED');
    return { refundId: id('re'), refundedMillimes: tx.refundedMillimes };
  },
};

// ─── Routes publiques de la page hébergée ─────────────────────────────────────
const luhn = (n: string) => {
  let sum = 0;
  for (let i = 0; i < n.length; i++) {
    let d = Number(n[n.length - 1 - i]);
    if (i % 2) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
};

const payBody = z.object({
  cardNumber: z.string().transform(s => s.replace(/\s+/g, '')).pipe(z.string().regex(/^\d{13,19}$/)),
  expiry: z.string().regex(/^(0[1-9]|1[0-2])\/\d{2}$/),
  cvc: z.string().regex(/^\d{3,4}$/),
  holder: z.string().min(2).max(80),
  /** Outil de test T12 : la passerelle « perd » la notification ; seule le rapprochement la retrouvera. */
  simulateLostNotification: z.boolean().optional(),
});

export const gatewayRouter = Router();

gatewayRouter.get('/sessions/:id', async (req, res) => {
  if (state.down) return res.status(503).json({ error: 'GATEWAY_DOWN', message: 'Passerelle indisponible' });
  const s = await GatewaySession.findById(req.params.id).lean();
  if (!s) return res.status(404).json({ error: 'NOT_FOUND', message: 'Session de paiement introuvable' });
  const paid = await GatewayTx.exists({ session: s._id, status: 'SUCCEEDED' });
  res.json({ id: s._id, merchant: s.merchant, orderRef: s.orderRef, amount: s.amountMillimes! / 1000, currency: s.currency, expiresAt: s.expiresAt, returnUrl: s.returnUrl, paid: !!paid });
});

gatewayRouter.post('/sessions/:id/pay', rateLimit(30, 60_000), async (req, res) => {
  if (state.down) return res.status(503).json({ error: 'GATEWAY_DOWN', message: 'Passerelle indisponible' });
  const s = await GatewaySession.findById(req.params.id);
  if (!s) return res.status(404).json({ error: 'NOT_FOUND', message: 'Session de paiement introuvable' });
  const parsed = payBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'CARD_INVALID', message: 'Informations de carte invalides' });
  const { cardNumber, expiry, simulateLostNotification } = parsed.data;

  // Une session déjà payée ne peut pas être débitée une seconde fois (double clic sur « Payer »).
  const already = await GatewayTx.findOne({ session: s._id, status: 'SUCCEEDED' });
  if (already) return res.json({ status: 'SUCCEEDED', txId: already._id, returnUrl: s.returnUrl, duplicate: true });

  const [mm, yy] = expiry.split('/').map(Number);
  const expired = new Date(2000 + yy, mm) <= new Date();
  let status: 'SUCCEEDED' | 'DECLINED' = 'DECLINED';
  let declineReason: string | undefined;
  if (!luhn(cardNumber)) declineReason = 'Numéro de carte invalide';
  else if (expired) declineReason = 'Carte expirée';
  else if (cardNumber === '4242424242424242') status = 'SUCCEEDED';
  else if (cardNumber === '4000000000000002') declineReason = 'Carte refusée par la banque';
  else declineReason = 'Carte inconnue (passerelle simulée : utilisez une carte d’essai)';

  let tx;
  try {
    tx = await GatewayTx.create({
      _id: id('tx'), session: s._id, orderRef: s.orderRef, amountMillimes: s.amountMillimes, currency: s.currency,
      status, declineReason, cardLast4: cardNumber.slice(-4),
    });
  } catch (e) {
    if ((e as { code?: number }).code !== 11000) throw e;
    const won = await GatewayTx.findOne({ session: s._id, status: 'SUCCEEDED' });
    return res.json({ status: 'SUCCEEDED', txId: won?._id, returnUrl: s.returnUrl, duplicate: true });
  }

  const ev: GatewayEvent = {
    eventId: id('evt'), type: status === 'SUCCEEDED' ? 'payment.succeeded' : 'payment.failed',
    orderRef: s.orderRef, amount: s.amountMillimes!, currency: s.currency!, txId: String(tx._id), createdAt: new Date().toISOString(),
  };
  if (!simulateLostNotification) {
    tx.notified = await notify(s.notifyUrl!, ev);
    await tx.save();
  }
  res.json({ status, declineReason, txId: tx._id, returnUrl: s.returnUrl });
});
