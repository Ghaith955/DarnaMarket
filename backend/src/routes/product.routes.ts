import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { Product } from '../models/product.model';
import { Category } from '../models/category.model';
import { Order } from '../models/order.model';
import { requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/role';
import { badRequest, conflict, forbidden, notFound } from '../utils/apiError';
import { toMillimes } from '../utils/money';
import { PLACEHOLDER } from '../services/csvImport.service';

const r = Router();

const image = z.string().max(700_000).refine(s => s === PLACEHOLDER || /^https:\/\//.test(s) || /^data:image\/(jpeg|png|webp);base64,/.test(s), 'Image invalide');
const l10n = z.object({ fr: z.string().trim().min(2).max(2000), en: z.string().trim().max(2000).default(''), ar: z.string().trim().max(2000).default('') });
const productBody = z.object({
  sku: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,30}$/).optional(),
  title: l10n,
  description: l10n,
  price: z.number().positive().max(1_000_000).refine(v => Number.isInteger(Math.round(v * 1000)) && Math.abs(v * 1000 - Math.round(v * 1000)) < 1e-6, 'Au plus 3 décimales'),
  vatRate: z.union([z.literal(0), z.literal(7), z.literal(13), z.literal(19)]).default(19),
  brand: z.string().trim().max(80).default(''),
  images: z.array(image).min(1).max(6),
  stock: z.number().int().min(0).max(100_000),
  category: z.string().refine(Types.ObjectId.isValid, 'Catégorie invalide'),
});

const oid = (raw: unknown) => { const id = String(raw); if (!Types.ObjectId.isValid(id)) throw notFound('Produit'); return id; };

r.get('/', async (_req, res) => res.json(await Product.find({ status: 'APPROVED' }).sort({ createdAt: -1 })));

r.get('/:id', async (req, res) => {
  const p = await Product.findOne({ _id: oid(req.params.id), status: 'APPROVED' });
  if (!p) throw notFound('Produit');
  res.json(p);
});

r.post('/', requireAuth, requireRole('FOURNISSEUR'), async (req, res) => {
  const d = productBody.parse(req.body);
  if (!(await Category.exists({ _id: d.category }))) throw badRequest('BAD_CATEGORY', 'Catégorie inconnue');
  const sku = d.sku ?? `DM-${Date.now().toString(36).toUpperCase()}`;
  const p = await Product.create({ ...d, sku, priceMillimes: toMillimes(d.price), vendor: req.user!.id, status: 'PENDING' });
  res.status(201).json(p);
});

/** Modification par le fournisseur : le produit repasse en validation. */
r.put('/:id', requireAuth, requireRole('FOURNISSEUR'), async (req, res) => {
  const p = await Product.findById(oid(req.params.id));
  if (!p) throw notFound('Produit');
  if (String(p.vendor) !== req.user!.id) throw forbidden();
  const d = productBody.parse(req.body);
  if (d.stock < p.reserved) throw conflict('STOCK_BELOW_RESERVED', `Stock minimum : ${p.reserved} (articles réservés)`);
  p.set({ ...d, sku: d.sku ?? p.sku, priceMillimes: toMillimes(d.price), status: 'PENDING', rejectionReason: undefined });
  await p.save();
  res.json(p);
});

r.patch('/:id/stock', requireAuth, requireRole('FOURNISSEUR', 'ADMIN'), async (req, res) => {
  const { stock } = z.object({ stock: z.number().int().min(0).max(100_000) }).parse(req.body);
  const filter: Record<string, unknown> = { _id: oid(req.params.id), reserved: { $lte: stock } };
  if (req.user!.role === 'FOURNISSEUR') filter.vendor = req.user!.id;
  const p = await Product.findOneAndUpdate(filter, { $set: { stock } }, { returnDocument: 'after' });
  if (!p) throw conflict('STOCK_BELOW_RESERVED', 'Stock inférieur aux réservations en cours, ou produit introuvable');
  res.json(p);
});

r.delete('/:id', requireAuth, requireRole('FOURNISSEUR', 'ADMIN'), async (req, res) => {
  const p = await Product.findById(oid(req.params.id));
  if (!p) throw notFound('Produit');
  if (req.user!.role === 'FOURNISSEUR' && String(p.vendor) !== req.user!.id) throw forbidden();
  if (p.reserved > 0) throw conflict('PRODUCT_RESERVED', 'Produit réservé par des commandes en cours');
  await p.deleteOne();
  res.status(204).end();
});

r.patch('/:id/status', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const d = z.object({ status: z.enum(['APPROVED', 'REJECTED', 'PENDING']), reason: z.string().trim().max(300).optional() }).parse(req.body);
  if (d.status === 'REJECTED' && !d.reason) throw badRequest('REASON_REQUIRED', 'Motif de refus requis');
  const p = await Product.findByIdAndUpdate(oid(req.params.id), { $set: { status: d.status, rejectionReason: d.status === 'REJECTED' ? d.reason : undefined } }, { returnDocument: 'after' });
  if (!p) throw notFound('Produit');
  res.json(p);
});

/** Avis réservé aux clients ayant reçu le produit ; un seul avis par client. */
r.post('/:id/reviews', requireAuth, requireRole('CLIENT'), async (req, res) => {
  const d = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().trim().min(2).max(1000) }).parse(req.body);
  const id = oid(req.params.id);
  const bought = await Order.exists({ customer: req.user!.id, status: 'DELIVERED', 'items.product': id });
  if (!bought) throw forbidden();
  const p = await Product.findOneAndUpdate(
    { _id: id, 'reviews.user': { $ne: req.user!.id } },
    { $push: { reviews: { user: req.user!.id, userName: req.user!.name, ...d } } },
    { returnDocument: 'after' },
  );
  if (!p) throw conflict('ALREADY_REVIEWED', 'Vous avez déjà donné votre avis');
  res.status(201).json(p);
});

export default r;
