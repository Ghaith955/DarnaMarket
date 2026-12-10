import { Schema, model, InferSchemaType, HydratedDocument } from 'mongoose';
import { l10n } from './category.model';

/**
 * Statuts (fiche paiement, section 5). « Panier » n'est pas stocké : ce n'est pas encore une commande.
 *  TO_CONFIRM  À confirmer (COD)          VALIDATED  Validée, en attente de paiement (carte)
 *  PAID        Payée                       EXPIRED    Expirée (stock libéré)
 *  PREPARING   En préparation              SHIPPED    Expédiée
 *  DELIVERED   Livrée                      CANCELLED  Annulée
 *  RETURNED    Retournée                   REFUNDED   Remboursée
 */
export const ORDER_STATUSES = ['TO_CONFIRM', 'VALIDATED', 'PAID', 'EXPIRED', 'PREPARING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED', 'REFUNDED'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

const itemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    vendor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    sku: String,
    title: l10n,
    image: String,
    unitMillimes: { type: Number, required: true },
    vatRate: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    returnedQty: { type: Number, default: 0 },
  },
  { _id: false },
);

const orderSchema = new Schema(
  {
    number: { type: String, required: true, unique: true },
    customer: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    /** Clé d'idempotence envoyée par le navigateur : un double clic renvoie la même commande. */
    idempotencyKey: { type: String, required: true },
    items: { type: [itemSchema], required: true },
    shipping: {
      fullName: { type: String, required: true },
      phone: { type: String, required: true },
      street: { type: String, required: true },
      city: { type: String, required: true },
      zip: { type: String, required: true },
      zone: { type: String, required: true },
    },
    paymentMethod: { type: String, enum: ['CASH_ON_DELIVERY', 'CARD'], required: true },
    /** Montants figés à la validation, en millimes. */
    deliveryFeeMillimes: { type: Number, required: true },
    totalHtMillimes: { type: Number, required: true },
    totalVatMillimes: { type: Number, required: true },
    totalMillimes: { type: Number, required: true },
    currency: { type: String, default: 'TND' },
    status: { type: String, enum: ORDER_STATUSES, required: true },
    /** RESERVED = mis de côté ; COMMITTED = décompté du stock ; RELEASED = rendu à la vente. */
    stockState: { type: String, enum: ['RESERVED', 'COMMITTED', 'RELEASED'], default: 'RESERVED' },
    expiresAt: Date,
    payment: {
      status: { type: String, enum: ['TO_COLLECT', 'PENDING', 'FAILED', 'PAID', 'REFUND_PENDING', 'REFUNDED', 'PARTIALLY_REFUNDED'], required: true },
      attempts: { type: Number, default: 0 },
      gatewayTxId: String,
      paidAt: Date,
      collectedMillimes: Number,
      discrepancyMillimes: Number,
      refundedMillimes: { type: Number, default: 0 },
      pendingRefundMillimes: Number,
      lastError: String,
    },
    calls: [{ at: { type: Date, default: Date.now }, result: { type: String, enum: ['CONFIRMED', 'UNREACHABLE', 'CANCELLED'] }, note: String, by: String }],
    history: [{ from: String, to: String, at: { type: Date, default: Date.now }, by: String, note: String }],
    riskFlags: [String],
    cancelReason: String,
    invoice: { type: Schema.Types.ObjectId, ref: 'Invoice' },
    creditNotes: [{ type: Schema.Types.ObjectId, ref: 'Invoice' }],
  },
  { timestamps: true },
);

orderSchema.index({ customer: 1, idempotencyKey: 1 }, { unique: true });
orderSchema.index({ status: 1, expiresAt: 1 });
orderSchema.index({ 'items.vendor': 1 });

orderSchema.set('toJSON', {
  transform: (_d, r: Record<string, any>) => {
    const t = (m?: number) => (m == null ? undefined : m / 1000);
    r.items = r.items.map((i: any) => ({ ...i, productId: i.product, vendorId: i.vendor, price: t(i.unitMillimes) }));
    r.deliveryFee = t(r.deliveryFeeMillimes);
    r.totalHt = t(r.totalHtMillimes);
    r.totalVat = t(r.totalVatMillimes);
    r.total = t(r.totalMillimes);
    r.customerId = r.customer?._id ?? r.customer;
    if (r.payment) {
      r.payment.collected = t(r.payment.collectedMillimes);
      r.payment.discrepancy = t(r.payment.discrepancyMillimes);
      r.payment.refunded = t(r.payment.refundedMillimes);
    }
    delete r.__v; delete r.idempotencyKey;
    return r;
  },
});

export type OrderDoc = HydratedDocument<InferSchemaType<typeof orderSchema>>;
export const Order = model('Order', orderSchema);
