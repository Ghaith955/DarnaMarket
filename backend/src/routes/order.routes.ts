import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { rules } from '../config/env';
import { ZONES, FREE_SHIPPING_FROM_MILLIMES, Zone } from '../config/shipping';
import { Order, OrderDoc } from '../models/order.model';
import { Invoice } from '../models/invoice.model';
import { requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/role';
import { badRequest, forbidden } from '../utils/apiError';
import { toMillimes } from '../utils/money';
import * as svc from '../services/order.service';

const r = Router();
r.use(requireAuth);

const zone = z.enum(Object.keys(ZONES) as [Zone, ...Zone[]]);
const items = z.array(z.object({ productId: z.string(), quantity: z.number() })).min(1).max(50);

/** Configuration publique utile au formulaire de commande. */
r.get('/config', (_req, res) => res.json({
  zones: Object.entries(ZONES).map(([id, z]) => ({ id, label: z.label, fee: z.feeMillimes / 1000, cod: z.cod })),
  freeShippingFrom: FREE_SHIPPING_FROM_MILLIMES / 1000,
  codMax: rules.codMaxMillimes / 1000,
  cardExpiryMinutes: rules.cardExpiryMinutes,
  currency: rules.currency,
}));

/** Devis serveur : total TTC, TVA par taux, frais de livraison, COD autorisé ou non. */
r.post('/quote', async (req, res) => {
  const d = z.object({ items, zone }).parse(req.body);
  const q = await svc.quote(d.items, d.zone);
  const t = (m: number) => m / 1000;
  res.json({
    lines: q.resolved.map(x => ({ productId: x.p.id, quantity: x.qty, unitPrice: t(x.p.priceMillimes), vatRate: x.p.vatRate })),
    deliveryFee: t(q.deliveryFeeMillimes),
    rates: q.tax.rates.map(x => ({ rate: x.rate, ht: t(x.ht), vat: t(x.vat), ttc: t(x.ttc) })),
    totalHt: t(q.tax.ht), totalVat: t(q.tax.vat), total: t(q.tax.ttc),
    codAllowed: q.codAllowed, codReason: q.codReason,
  });
});

r.post('/', requireRole('CLIENT'), async (req, res) => {
  const key = req.header('Idempotency-Key');
  if (!key || !/^[A-Za-z0-9_-]{8,80}$/.test(key)) throw badRequest('IDEMPOTENCY_KEY', 'En-tête Idempotency-Key manquant');
  const d = z.object({
    items,
    paymentMethod: z.enum(['CASH_ON_DELIVERY', 'CARD']),
    shipping: z.object({
      fullName: z.string().trim().min(2).max(80),
      phone: z.string().trim().regex(/^\+?[\d\s]{8,20}$/, 'Téléphone invalide'),
      street: z.string().trim().min(3).max(200),
      city: z.string().trim().min(2).max(80),
      zip: z.string().trim().regex(/^\d{4}$/, 'Code postal à 4 chiffres'),
      zone,
    }),
  }).parse(req.body);
  const out = await svc.placeOrder(req.user!.id, d, key);
  res.status(out.replay ? 200 : 201).json({ order: out.order, payUrl: out.payUrl, replay: out.replay });
});

r.get('/mine', requireRole('CLIENT'), async (req, res) => {
  res.json(await Order.find({ customer: req.user!.id }).sort({ createdAt: -1 }));
});

// ─── Accès à une commande ─────────────────────────────────────────────────────
const canSee = (req: Request, o: OrderDoc) =>
  req.user!.role === 'ADMIN' || String(o.customer) === req.user!.id ||
  (req.user!.role === 'FOURNISSEUR' && o.items.some(i => String(i.vendor) === req.user!.id));

/**
 * Opérations logistiques (appel, expédition, livraison, retour) : l'administrateur, ou le fournisseur
 * seulement s'il possède TOUTES les lignes. Une commande mixte (plusieurs fournisseurs) est traitée par l'administration :
 * un fournisseur ne peut pas livrer, encaisser ni rembourser les articles d'un autre.
 */
const canOperate = (req: Request, o: OrderDoc) =>
  req.user!.role === 'ADMIN' || (req.user!.role === 'FOURNISSEUR' && o.items.every(i => String(i.vendor) === req.user!.id));

async function load(req: Request, _res: Response, next: NextFunction) {
  const o = await svc.findOrder(String(req.params.id));
  if (!canSee(req, o)) throw forbidden();
  (req as Request & { order: OrderDoc }).order = o;
  next();
}
const order = (req: Request) => (req as Request & { order: OrderDoc }).order;
const operator = (req: Request) => { if (!canOperate(req, order(req))) throw forbidden(); return `${req.user!.role.toLowerCase()}:${req.user!.name}`; };

r.get('/:id', load, async (req, res) => {
  const o = await order(req).populate('customer', 'name email phone');
  const json = o.toJSON() as Record<string, any>;
  if (req.user!.role === 'FOURNISSEUR') {
    // Un fournisseur ne voit que ses lignes ; factures et montants globaux restent à l'administration et au client.
    json.items = json.items.filter((i: any) => String(i.vendorId) === req.user!.id);
    json.canOperate = canOperate(req, o);
    return res.json({ ...json, documents: [] });
  }
  const docs = await Invoice.find({ order: o._id }).select('number kind totalMillimes createdAt').sort({ createdAt: 1 });
  res.json({ ...json, canOperate: canOperate(req, o), documents: docs.map(d => ({ _id: d._id, number: d.number, kind: d.kind, total: d.totalMillimes! / 1000, createdAt: d.createdAt })) });
});

r.post('/:id/pay', load, async (req, res) => {
  if (String(order(req).customer) !== req.user!.id) throw forbidden();
  res.json({ payUrl: await svc.retryPayment(order(req)) });
});

r.post('/:id/cancel', load, async (req, res) => {
  const { reason } = z.object({ reason: z.string().trim().max(200).optional() }).parse(req.body ?? {});
  const o = order(req);
  const isOwner = String(o.customer) === req.user!.id;
  if (!isOwner && req.user!.role !== 'ADMIN') throw forbidden();
  res.json(await svc.cancel(o, isOwner ? 'client' : `admin:${req.user!.name}`, reason || (isOwner ? 'Demande du client' : 'Annulée par la boutique'), isOwner));
});

r.post('/:id/calls', load, async (req, res) => {
  const d = z.object({ result: z.enum(['CONFIRMED', 'UNREACHABLE', 'CANCELLED']), note: z.string().trim().max(300).optional() }).parse(req.body);
  res.json(await svc.logCall(order(req), operator(req), d.result, d.note));
});

r.post('/:id/prepare', load, async (req, res) => res.json(await svc.prepare(order(req), operator(req))));
r.post('/:id/ship', load, async (req, res) => res.json(await svc.ship(order(req), operator(req))));

r.post('/:id/deliver', load, async (req, res) => {
  const { collected } = z.object({ collected: z.number().nonnegative().optional() }).parse(req.body ?? {});
  res.json(await svc.deliver(order(req), operator(req), collected == null ? undefined : toMillimes(collected)));
});

r.post('/:id/return', load, async (req, res) => {
  const d = z.object({ intact: z.boolean().default(true), reason: z.string().trim().min(2).max(200) }).parse(req.body);
  res.json(await svc.returnOrder(order(req), operator(req), d.intact, d.reason));
});

r.post('/:id/partial-return', load, async (req, res) => {
  const d = z.object({
    items: z.array(z.object({ productId: z.string(), quantity: z.number().int().min(1), intact: z.boolean().default(true) })).min(1),
    reason: z.string().trim().min(2).max(200),
  }).parse(req.body);
  if (req.user!.role !== 'ADMIN') throw forbidden();
  res.json(await svc.partialReturn(order(req), `admin:${req.user!.name}`, d.items, d.reason));
});

export default r;
