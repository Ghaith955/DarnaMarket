import { Router } from 'express';
import { z } from 'zod';
import { Category } from '../models/category.model';
import { Product } from '../models/product.model';
import { requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/role';
import { conflict, notFound } from '../utils/apiError';

const r = Router();

r.get('/', async (_req, res) => res.json(await Category.find().sort({ 'name.fr': 1 })));

r.post('/', requireAuth, requireRole('ADMIN'), async (req, res) => {
  const d = z.object({
    slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,40}$/),
    name: z.object({ fr: z.string().trim().min(2), en: z.string().trim().default(''), ar: z.string().trim().default('') }),
    parent: z.string().nullable().optional(),
  }).parse(req.body);
  if (d.parent && !(await Category.exists({ _id: d.parent }))) throw notFound('Catégorie parente');
  res.status(201).json(await Category.create({ ...d, parent: d.parent || null }));
});

/** Refus si la catégorie a des sous-catégories ou des produits. */
r.delete('/:id', requireAuth, requireRole('ADMIN'), async (req, res) => {
  if ((await Category.exists({ parent: req.params.id })) || (await Product.exists({ category: req.params.id }))) {
    throw conflict('CATEGORY_IN_USE', 'Catégorie utilisée');
  }
  await Category.deleteOne({ _id: req.params.id });
  res.status(204).end();
});

export default r;
