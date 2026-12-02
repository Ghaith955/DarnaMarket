import { Router } from 'express';
import { z } from 'zod';
import { Role, User } from '../models/user.model';
import { Product } from '../models/product.model';
import { Order, ORDER_STATUSES } from '../models/order.model';
import { PaymentEvent } from '../models/paymentEvent.model';
import { requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/role';
import { badRequest, notFound } from '../utils/apiError';
import { gatewayState } from '../gateway/gateway';
import { reconcile } from '../services/order.service';
import { importProducts } from '../services/csvImport.service';

const r = Router();
r.use(requireAuth, requireRole('ADMIN'));

r.get('/users', async (_req, res) => res.json(await User.find().sort({ createdAt: -1 })));

r.patch('/users/:id', async (req, res) => {
  const d = z.object({ isBlocked: z.boolean().optional(), isApproved: z.boolean().optional() }).parse(req.body);
  if (String(req.params.id) === req.user!.id && d.isBlocked) throw badRequest('SELF_BLOCK', 'Impossible de se bloquer soi-même');
  const u = await User.findByIdAndUpdate(req.params.id, { $set: d }, { returnDocument: 'after' });
  if (!u) throw notFound('Utilisateur');
  res.json(u);
});

r.get('/products', async (_req, res) => res.json(await Product.find().sort({ createdAt: -1 })));

r.get('/orders', async (req, res) => {
  const status = z.enum(ORDER_STATUSES).optional().parse(req.query.status || undefined);
  res.json(await Order.find(status ? { status } : {}).sort({ createdAt: -1 }).limit(500).populate('customer', 'name email phone'));
});

r.get('/stats', async (_req, res) => {
  const [clients, vendors, pendingVendors, products, pendingProducts, byStatus, revenue] = await Promise.all([
    User.countDocuments({ role: Role.CLIENT }),
    User.countDocuments({ role: Role.FOURNISSEUR }),
    User.countDocuments({ role: Role.FOURNISSEUR, isApproved: false }),
    Product.countDocuments(),
    Product.countDocuments({ status: 'PENDING' }),
    Order.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    Order.aggregate([{ $match: { 'payment.status': { $in: ['PAID', 'PARTIALLY_REFUNDED'] } } }, { $group: { _id: null, s: { $sum: { $subtract: ['$totalMillimes', { $ifNull: ['$payment.refundedMillimes', 0] }] } } } }]),
  ]);
  const statuses = Object.fromEntries(byStatus.map(s => [s._id, s.n]));
  res.json({
    clients, vendors, pendingVendors, products, pendingProducts, statuses,
    orders: Object.values(statuses).reduce((a: number, b) => a + (b as number), 0),
    toConfirm: statuses.TO_CONFIRM ?? 0,
    revenue: (revenue[0]?.s ?? 0) / 1000,
  });
});

// ─── Paiement : journal, rapprochement, passerelle ────────────────────────────
r.get('/payments/events', async (_req, res) => {
  const list = await PaymentEvent.find().sort({ createdAt: -1 }).limit(200).lean();
  res.json(list.map(e => ({ ...e, amount: e.amountMillimes == null ? undefined : e.amountMillimes / 1000 })));
});

r.post('/payments/reconcile', async (_req, res) => res.json(await reconcile()));

r.get('/gateway', (_req, res) => res.json({ down: gatewayState.isDown() }));
r.put('/gateway', (req, res) => {
  const { down } = z.object({ down: z.boolean() }).parse(req.body);
  gatewayState.setDown(down);
  console.warn(`[passerelle] ${down ? 'mise HORS SERVICE (test)' : 'remise en service'} par ${req.user!.email}`);
  res.json({ down });
});

/** C7 : état de caisse du jour — espèces encaissées par le livreur vs montants dus. */
r.get('/cash-report', async (req, res) => {
  const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().parse(req.query.date || undefined) ?? new Date().toISOString().slice(0, 10);
  const from = new Date(`${day}T00:00:00`), to = new Date(from.getTime() + 86400_000);
  const orders = await Order.find({ paymentMethod: 'CASH_ON_DELIVERY', 'payment.paidAt': { $gte: from, $lt: to } }).sort({ 'payment.paidAt': 1 });
  const rows = orders.map(o => ({
    _id: o._id, number: o.number, customer: o.shipping?.fullName, due: o.totalMillimes / 1000,
    collected: (o.payment?.collectedMillimes ?? 0) / 1000, discrepancy: (o.payment?.discrepancyMillimes ?? 0) / 1000,
  }));
  const sum = (k: 'due' | 'collected' | 'discrepancy') => Math.round(rows.reduce((s, r) => s + r[k] * 1000, 0)) / 1000;
  res.json({ date: day, rows, totalDue: sum('due'), totalCollected: sum('collected'), totalDiscrepancy: sum('discrepancy') });
});

// ─── Import CSV du catalogue ──────────────────────────────────────────────────
r.post('/import/products', async (req, res) => {
  const d = z.object({ csv: z.string().min(10).max(2_000_000), dryRun: z.boolean().default(true) }).parse(req.body);
  const out = await importProducts(d.csv, d.dryRun);
  if ('error' in out) throw badRequest('CSV_INVALID', out.error);
  res.json(out);
});

export default r;
