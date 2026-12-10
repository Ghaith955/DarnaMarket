import { Injectable, computed, inject, signal } from '@angular/core';
import { Category, Product, ProductStatus, User } from '../models';
import { ApiService } from './api.service';

/**
 * Catalogue et listes partagées, chargés depuis l'API et gardés dans des signaux.
 * Toute écriture passe par l'API puis rafraîchit la liste concernée.
 */
@Injectable({ providedIn: 'root' })
export class DataService {
  private api = inject(ApiService);

  readonly categories = signal<Category[]>([]);
  readonly approved = signal<Product[]>([]);
  readonly loaded = signal(false);
  readonly loadError = signal(false);
  /** Listes réservées (admin / fournisseur), chargées à la demande. */
  readonly users = signal<User[]>([]);
  readonly allProducts = signal<Product[]>([]);
  readonly myProducts = signal<Product[]>([]);

  readonly roots = computed(() => this.categories().filter(c => !c.parent));

  constructor() { this.loadCatalog(); }

  /** L'hébergement gratuit endort l'API : on réessaie toutes les 5 s pendant ~2 minutes le temps qu'elle se réveille. */
  async loadCatalog(attempt = 0): Promise<void> {
    try {
      const [cats, prods] = await Promise.all([this.api.get<Category[]>('/categories'), this.api.get<Product[]>('/products')]);
      this.categories.set(cats);
      this.approved.set(prods);
      this.loadError.set(false);
      this.loaded.set(true);
    } catch {
      this.loadError.set(true);
      if (attempt < 24) { setTimeout(() => this.loadCatalog(attempt + 1), 5000); } else { this.loaded.set(true); }
    }
  }

  children(id: string) { return this.categories().filter(c => c.parent === id); }
  category(id: string) { return this.categories().find(c => c._id === id); }
  product(id: string) {
    return this.approved().find(p => p._id === id) ?? this.myProducts().find(p => p._id === id) ?? this.allProducts().find(p => p._id === id);
  }
  /** Relit un produit (stock à jour) et met le catalogue en cache à jour. */
  async refreshProduct(id: string) {
    const p = await this.api.get<Product>(`/products/${id}`);
    this.approved.update(l => (l.some(x => x._id === id) ? l.map(x => (x._id === id ? p : x)) : [...l, p]));
    return p;
  }

  // ---------- Catégories (admin) ----------
  async addCategory(c: Omit<Category, '_id'>) { await this.api.post('/categories', c); await this.loadCatalog(); }
  async deleteCategory(id: string) { await this.api.delete(`/categories/${id}`); await this.loadCatalog(); }

  // ---------- Produits ----------
  async loadMyProducts() { this.myProducts.set(await this.api.get<Product[]>('/vendor/products')); }
  async loadAllProducts() { this.allProducts.set(await this.api.get<Product[]>('/admin/products')); }
  async saveProduct(id: string | undefined, body: unknown) {
    if (id) await this.api.put(`/products/${id}`, body); else await this.api.post('/products', body);
    await this.loadMyProducts();
  }
  async deleteProduct(id: string) { await this.api.delete(`/products/${id}`); await this.loadMyProducts(); }
  async setStock(id: string, stock: number) {
    const p = await this.api.patch<Product>(`/products/${id}/stock`, { stock });
    this.myProducts.update(l => l.map(x => (x._id === id ? p : x)));
    this.allProducts.update(l => l.map(x => (x._id === id ? p : x)));
  }
  async setProductStatus(id: string, status: ProductStatus, reason?: string) {
    await this.api.patch(`/products/${id}/status`, { status, reason });
    await Promise.all([this.loadAllProducts(), this.loadCatalog()]);
  }
  async addReview(productId: string, rating: number, comment: string) {
    const p = await this.api.post<Product>(`/products/${productId}/reviews`, { rating, comment });
    this.approved.update(l => l.map(x => (x._id === productId ? p : x)));
  }

  // ---------- Utilisateurs (admin) ----------
  async loadUsers() { this.users.set(await this.api.get<User[]>('/admin/users')); }
  user(id: string) { return this.users().find(u => u._id === id); }
  async updateUser(id: string, patch: Partial<Pick<User, 'isBlocked' | 'isApproved'>>) {
    const u = await this.api.patch<User>(`/admin/users/${id}`, patch);
    this.users.update(l => l.map(x => (x._id === id ? u : x)));
  }
}
