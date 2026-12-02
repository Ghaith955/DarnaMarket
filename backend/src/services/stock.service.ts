import { Types } from 'mongoose';
import { Product } from '../models/product.model';

export interface StockLine { product: Types.ObjectId | string; quantity: number }

/**
 * Réservation atomique : la mise à jour ne s'applique que si (stock − réservé) ≥ quantité,
 * vérifié par MongoDB dans la même opération. Deux acheteurs du dernier article :
 * un seul obtient la réservation, l'autre reçoit « indisponible ». Le stock ne passe jamais sous zéro.
 * Sans transaction (MongoDB autonome), on compense en libérant ce qui a déjà été réservé.
 */
export async function reserve(lines: StockLine[]): Promise<{ ok: true } | { ok: false; product: string }> {
  const done: StockLine[] = [];
  for (const l of lines) {
    const r = await Product.updateOne(
      { _id: l.product, status: 'APPROVED', $expr: { $gte: [{ $subtract: ['$stock', '$reserved'] }, l.quantity] } },
      { $inc: { reserved: l.quantity } },
    );
    if (r.modifiedCount !== 1) {
      await release(done);
      return { ok: false, product: String(l.product) };
    }
    done.push(l);
  }
  return { ok: true };
}

/** Libère une réservation (expiration, annulation, refus). */
export async function release(lines: StockLine[]) {
  for (const l of lines) {
    await Product.updateOne({ _id: l.product, reserved: { $gte: l.quantity } }, { $inc: { reserved: -l.quantity } });
  }
}

/** Décompte définitif (paiement confirmé ou livraison COD) : la réservation devient une sortie de stock. */
export async function commit(lines: StockLine[]) {
  for (const l of lines) {
    await Product.updateOne(
      { _id: l.product, reserved: { $gte: l.quantity }, stock: { $gte: l.quantity } },
      { $inc: { reserved: -l.quantity, stock: -l.quantity } },
    );
  }
}

/** Remise en stock d'articles déjà décomptés (retour d'un produit intact, annulation après paiement). */
export async function restock(lines: StockLine[]) {
  for (const l of lines) await Product.updateOne({ _id: l.product }, { $inc: { stock: l.quantity } });
}
