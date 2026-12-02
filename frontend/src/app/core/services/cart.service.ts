import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { CartItem, Product } from '../models';
import { DataService } from './data.service';

/**
 * Panier local : aucune réservation de stock (un panier abandonné ne bloque pas la vente).
 * Les prix affichés ici sont indicatifs ; le serveur recalcule tout à la validation.
 */
@Injectable({ providedIn: 'root' })
export class CartService {
  private data = inject(DataService);
  readonly items = signal<CartItem[]>(this.load());
  readonly count = computed(() => this.items().reduce((n, i) => n + i.quantity, 0));
  readonly total = computed(() => Math.round(this.items().reduce((s, i) => s + i.price * 1000 * i.quantity, 0)) / 1000);

  constructor() {
    effect(() => { try { localStorage.setItem('darna_cart', JSON.stringify(this.items())); } catch { /* stockage indisponible */ } });
  }
  private load(): CartItem[] {
    try {
      const l = JSON.parse(localStorage.getItem('darna_cart') ?? '[]');
      return Array.isArray(l) ? l.filter((i: CartItem) => Number.isInteger(i.quantity) && i.quantity > 0) : [];
    } catch { return []; }
  }

  available(productId: string) { return this.data.product(productId)?.available ?? 0; }

  /** Ajoute en plafonnant à la quantité disponible ; renvoie false si rien n'a pu être ajouté. */
  add(p: Product, quantity = 1): boolean {
    if (p.available <= 0 || quantity < 1) return false;
    let added = false;
    this.items.update(list => {
      const found = list.find(i => i.productId === p._id);
      const next = Math.min((found?.quantity ?? 0) + quantity, p.available);
      added = next > (found?.quantity ?? 0);
      if (found) return list.map(i => (i.productId === p._id ? { ...i, quantity: next, price: p.price } : i));
      return [...list, { productId: p._id, vendorId: p.vendor, title: p.title, price: p.price, image: p.images[0], quantity: next }];
    });
    return added;
  }
  setQty(productId: string, quantity: number) {
    const max = this.available(productId);
    if (!Number.isFinite(quantity)) return;
    const q = Math.max(1, Math.min(Math.floor(quantity), Math.max(max, 1)));
    this.items.update(l => l.map(i => (i.productId === productId ? { ...i, quantity: q } : i)));
  }
  remove(productId: string) { this.items.update(l => l.filter(i => i.productId !== productId)); }
  clear() { this.items.set([]); }
}
