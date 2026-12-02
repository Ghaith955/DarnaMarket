import { Schema, model } from 'mongoose';

/**
 * Journal des notifications de paiement reçues. Jamais de numéro de carte ni de secret ici.
 * eventId unique : rejouer une notification déjà traitée est détecté et ignoré.
 */
const paymentEventSchema = new Schema(
  {
    eventId: { type: String, required: true },
    orderNumber: String,
    type: String,
    amountMillimes: Number,
    currency: String,
    gatewayTxId: String,
    outcome: {
      type: String,
      enum: ['ACCEPTED', 'DECLINED_RECORDED', 'DUPLICATE', 'REJECTED_SIGNATURE', 'REJECTED_AMOUNT', 'REJECTED_UNKNOWN_ORDER', 'REJECTED_PAYLOAD', 'IGNORED_STATUS', 'LATE_REACTIVATED', 'LATE_REFUNDED', 'RECONCILED'],
      required: true,
    },
    detail: String,
    source: { type: String, enum: ['WEBHOOK', 'RECONCILIATION'], default: 'WEBHOOK' },
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

/** Seuls les événements réellement traités occupent l'identifiant ; les rejets peuvent se répéter. */
paymentEventSchema.index({ eventId: 1 }, { unique: true, partialFilterExpression: { outcome: { $in: ['ACCEPTED', 'DECLINED_RECORDED', 'LATE_REACTIVATED', 'LATE_REFUNDED', 'IGNORED_STATUS', 'RECONCILED'] } } });

export const PaymentEvent = model('PaymentEvent', paymentEventSchema);
