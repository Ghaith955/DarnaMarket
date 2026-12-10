import { Schema, model } from 'mongoose';

/**
 * Facture ou avoir. Aucune route ne supprime ni ne modifie une facture :
 * une annulation ou un retour produit un avoir (kind = CREDIT_NOTE) qui la référence.
 */
const invoiceSchema = new Schema(
  {
    number: { type: String, required: true, unique: true },
    kind: { type: String, enum: ['INVOICE', 'CREDIT_NOTE'], required: true },
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
    orderNumber: String,
    relatedInvoice: { type: Schema.Types.ObjectId, ref: 'Invoice' },
    reason: String,
    customer: { name: String, email: String, phone: String, address: String },
    lines: [{
      _id: false, label: String, sku: String, quantity: Number, unitTtcMillimes: Number, vatRate: Number,
      htMillimes: Number, vatMillimes: Number, ttcMillimes: Number,
    }],
    rates: [{ _id: false, rate: Number, ht: Number, vat: Number, ttc: Number }],
    totalHtMillimes: Number,
    totalVatMillimes: Number,
    totalMillimes: Number,
    currency: { type: String, default: 'TND' },
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

/** Une seule facture par commande (les avoirs peuvent être plusieurs). */
invoiceSchema.index({ order: 1 }, { unique: true, partialFilterExpression: { kind: 'INVOICE' } });

export const Invoice = model('Invoice', invoiceSchema);
