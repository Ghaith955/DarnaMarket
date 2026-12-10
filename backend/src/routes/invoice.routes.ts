import { Router } from 'express';
import { Types } from 'mongoose';
import { Invoice } from '../models/invoice.model';
import { Order } from '../models/order.model';
import { requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/role';
import { forbidden, notFound } from '../utils/apiError';

const r = Router();
r.use(requireAuth);

const t = (m?: number | null) => (m == null ? undefined : m / 1000);
const out = (i: any) => ({
  _id: i._id, number: i.number, kind: i.kind, order: i.order, orderNumber: i.orderNumber, reason: i.reason,
  relatedInvoice: i.relatedInvoice, customer: i.customer, createdAt: i.createdAt, currency: i.currency,
  lines: i.lines.map((l: any) => ({ label: l.label, sku: l.sku, quantity: l.quantity, unitTtc: t(l.unitTtcMillimes), vatRate: l.vatRate, ht: t(l.htMillimes), vat: t(l.vatMillimes), ttc: t(l.ttcMillimes) })),
  rates: i.rates.map((x: any) => ({ rate: x.rate, ht: t(x.ht), vat: t(x.vat), ttc: t(x.ttc) })),
  totalHt: t(i.totalHtMillimes), totalVat: t(i.totalVatMillimes), total: t(i.totalMillimes),
});

/** Registre des factures et avoirs (admin) : numérotation continue vérifiable. */
r.get('/', requireRole('ADMIN'), async (_req, res) => {
  const list = await Invoice.find().sort({ kind: 1, number: 1 }).lean();
  res.json(list.map(out));
});

r.get('/:id', async (req, res) => {
  if (!Types.ObjectId.isValid(String(req.params.id))) throw notFound('Facture');
  const inv = await Invoice.findById(req.params.id).lean();
  if (!inv) throw notFound('Facture');
  if (req.user!.role !== 'ADMIN') {
    const o = await Order.findById(inv.order).select('customer');
    if (!o || String(o.customer) !== req.user!.id) throw forbidden();
  }
  res.json(out(inv));
});

export default r;
