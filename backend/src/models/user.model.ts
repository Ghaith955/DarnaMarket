import { Schema, model, InferSchemaType, HydratedDocument } from 'mongoose';
import bcrypt from 'bcryptjs';

export enum Role { CLIENT = 'CLIENT', FOURNISSEUR = 'FOURNISSEUR', ADMIN = 'ADMIN' }

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: Object.values(Role), default: Role.CLIENT },
    phone: String,
    address: String,
    city: String,
    isBlocked: { type: Boolean, default: false },
    isApproved: { type: Boolean, default: true },
    resetTokenHash: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_d, r: Record<string, unknown>) => {
        delete r.password; delete r.resetTokenHash; delete r.resetTokenExpires; delete r.__v;
        return r;
      },
    },
  },
);

userSchema.pre('save', async function () {
  if (this.isModified('password')) this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.checkPassword = function (plain: string) {
  return bcrypt.compare(plain, this.password);
};

export type UserDoc = HydratedDocument<InferSchemaType<typeof userSchema>> & { checkPassword(p: string): Promise<boolean> };
export const User = model('User', userSchema);
