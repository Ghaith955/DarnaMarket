import { Schema, model } from 'mongoose';
import { l10n } from './category.model';

const reviewSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    userName: String,
    rating: { type: Number, min: 1, max: 5, required: true },
    comment: { type: String, maxlength: 1000 },
  },
  { timestamps: true },
);

const productSchema = new Schema(
  {
    /** Référence unique : clé de l'import CSV. */
    sku: { type: String, required: true, unique: true, trim: true, uppercase: true },
    title: l10n,
    description: l10n,
    /** Prix TTC en millimes (entier). */
    priceMillimes: { type: Number, required: true, min: 0, validate: Number.isInteger },
    vatRate: { type: Number, enum: [0, 7, 13, 19], default: 19 },
    brand: { type: String, default: '' },
    images: { type: [String], default: [] },
    /** Stock physique. */
    stock: { type: Number, required: true, min: 0, validate: Number.isInteger },
    /** Quantité réservée par des commandes validées mais pas encore payées/livrées. Toujours <= stock. */
    reserved: { type: Number, default: 0, min: 0 },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    vendor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'PENDING' },
    rejectionReason: String,
    reviews: { type: [reviewSchema], default: [] },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_d, r: Record<string, any>) => {
        r.price = r.priceMillimes / 1000;
        r.available = Math.max(0, r.stock - (r.reserved ?? 0));
        r.reviews = (r.reviews ?? []).map((x: any) => ({ userId: x.user, userName: x.userName, rating: x.rating, comment: x.comment, createdAt: x.createdAt }));
        delete r.priceMillimes; delete r.__v;
        return r;
      },
    },
  },
);

productSchema.index({ status: 1, category: 1 });
productSchema.index({ vendor: 1 });

export const Product = model('Product', productSchema);
