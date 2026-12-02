import { Schema, model } from 'mongoose';

export const l10n = { fr: { type: String, required: true }, en: { type: String, default: '' }, ar: { type: String, default: '' } };

const categorySchema = new Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: l10n,
    parent: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
  },
  { timestamps: true, toJSON: { versionKey: false } },
);

export const Category = model('Category', categorySchema);
