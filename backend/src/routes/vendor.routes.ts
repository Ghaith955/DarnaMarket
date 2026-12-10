import { Router } from 'express';
import { Types } from 'mongoose';
import { Product } from '../models/product.model';
import { Order } from '../models/order.model';
import { requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/role';

const r = Router();
r.use(requireAuth, requireRole('FOURNISSEUR'));

r.get('/products', async (req, res) => res.json(await Product.find({ vendor: req.user!.id }).sort({ createdAt: -1 })));

/** Commandes contenant au moins un article du fournisseur ; seules ses lignes sont renvoyées. */
r.get('/orders', async (req, res) => {
  const me = req.user!.id;
  const orders = await Order.find({ 'items.vendor': me }).sort({ createdAt: -1 }).limit(300).populate('customer', 'name phone');
  res.json(orders.map(o => {
    const j = o.toJSON() as any;
    j.items = j.items.filter((i: any) => String(i.vendor) === me);
    j.subtotal = j.items.reduce((s: number, i: any) => s + i.unitMillimes * i.quantity, 0) / 1000;
    return j;
  }));
});

r.get('/stats', async (req, res) => {
  const me = new Types.ObjectId(req.user!.id);
  const [products, pending, lowStock, sales] = await Promise.all([
    Product.countDocuments({ vendor: me }),
    Product.countDocuments({ vendor: me, status: 'PENDING' }),
    Product.countDocuments({ vendor: me, $expr: { $lte: [{ $subtract: ['$stock', '$reserved'] }, 3] } }),
    Order.aggregate([
      { $match: { 'items.vendor': me, status: { $in: ['PAID', 'PREPARING', 'SHIPPED', 'DELIVERED'] } } },
      { $unwind: '$items' }, { $match: { 'items.vendor': me } },
      { $group: { _id: null, orders: { $addToSet: '$_id' }, units: { $sum: '$items.quantity' }, revenue: { $sum: { $multiply: ['$items.unitMillimes', '$items.quantity'] } } } },
    ]),
  ]);
  const s = sales[0];
  res.json({ products, pending, lowStock, orders: s?.orders.length ?? 0, units: s?.units ?? 0, revenue: (s?.revenue ?? 0) / 1000 });
});

export default r;
