import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { DataService } from '../../core/services/data.service';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { Product, apiMessage, ratingOf } from '../../core/models';
import { ImageGalleryComponent } from '../../shared/components/image-gallery.component';
import { LocalizedPipe } from '../../shared/localized.pipe';
import { TndPipe } from '../../shared/tnd.pipe';

@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [FormsModule, RouterLink, DecimalPipe, DatePipe, TranslatePipe, LocalizedPipe, TndPipe, ImageGalleryComponent],
  template: `
  <div class="page">
    @if (product(); as p) {
      <a routerLink="/catalogue" class="link text-sm">{{ 'NAV.CATALOGUE' | translate }}</a>
      <div class="grid md:grid-cols-2 gap-10 mt-4">
        <app-image-gallery [images]="p.images" [alt]="p.title | localized" />

        <div class="space-y-5 md:pt-6">
          <div class="text-sm text-ink-mute">{{ p.brand }} · {{ categoryName() | localized }}</div>
          <h1 class="text-3xl font-semibold tracking-tight leading-tight">{{ p.title | localized }}</h1>
          @if (p.reviews.length) {
            <div class="text-sm text-ink-soft"><span class="text-safran" aria-hidden="true">★</span> {{ rating() | number: '1.1-1' }} · {{ p.reviews.length }} {{ 'PRODUCT.REVIEWS' | translate }}</div>
          }
          <div>
            <div class="text-3xl font-semibold tabular-nums">{{ p.price | tnd }}</div>
            <div class="text-xs text-ink-mute mt-1">{{ 'PRODUCT.TTC' | translate: { rate: p.vatRate } }}</div>
          </div>
          <p class="text-ink-soft leading-relaxed max-w-[60ch]">{{ p.description | localized }}</p>
          <p class="text-sm font-medium" [class]="p.available > 0 ? 'text-zellige' : 'text-brique'">
            {{ (p.available > 0 ? 'PRODUCT.IN_STOCK' : 'SHOP.OUT_OF_STOCK') | translate }}
            @if (p.available > 0 && p.available <= 5) { — {{ 'PRODUCT.ONLY_LEFT' | translate: { count: p.available } }} }
          </p>

          @if (canBuy() && p.available > 0) {
            <div class="flex items-end gap-3">
              <div>
                <label class="label" for="qty">{{ 'COMMON.QUANTITY' | translate }}</label>
                <select id="qty" class="input w-24" [(ngModel)]="qty">
                  @for (n of qtyOptions(); track n) { <option [ngValue]="n">{{ n }}</option> }
                </select>
              </div>
              <button class="btn px-6" (click)="add()">{{ 'SHOP.ADD_TO_CART' | translate }}</button>
            </div>
            @if (added()) { <p class="notice-ok" role="status">{{ 'SHOP.ADDED' | translate }} — <a routerLink="/cart" class="underline">{{ 'CART.VIEW' | translate }}</a></p> }
          }
          <p class="text-xs text-ink-mute">{{ 'PRODUCT.SKU' | translate }} {{ p.sku }}</p>
        </div>
      </div>

      <section class="mt-16 max-w-3xl">
        <h2 class="h2">{{ 'PRODUCT.REVIEWS' | translate }}</h2>
        @for (r of p.reviews; track $index) {
          <div class="py-4 border-b border-line">
            <div class="flex items-center justify-between text-sm">
              <span class="font-medium">{{ r.userName }}</span>
              <span class="text-ink-mute">{{ r.createdAt | date: 'dd/MM/yyyy' }}</span>
            </div>
            <div class="text-safran text-sm" [attr.aria-label]="r.rating + '/5'">{{ stars(r.rating) }}</div>
            <p class="text-sm mt-1 text-ink-soft">{{ r.comment }}</p>
          </div>
        } @empty {
          <p class="text-ink-mute text-sm mb-4">{{ 'PRODUCT.NO_REVIEWS' | translate }}</p>
        }

        @if (auth.role() === 'CLIENT' && !reviewed()) {
          <div class="panel space-y-3 mt-6 max-w-xl">
            <h3 class="font-medium">{{ 'PRODUCT.LEAVE_REVIEW' | translate }}</h3>
            <p class="text-xs text-ink-mute">{{ 'PRODUCT.REVIEW_RULE' | translate }}</p>
            <label class="label" for="rating">{{ 'PRODUCT.RATING' | translate }}</label>
            <select id="rating" class="input w-36" [(ngModel)]="ratingValue">
              @for (n of [5, 4, 3, 2, 1]; track n) { <option [ngValue]="n">{{ stars(n) }}</option> }
            </select>
            <label class="label" for="comment">{{ 'PRODUCT.COMMENT' | translate }}</label>
            <textarea id="comment" class="input" rows="3" maxlength="1000" [(ngModel)]="comment"></textarea>
            @if (reviewError()) { <p class="notice-err" role="alert">{{ reviewError() }}</p> }
            <button class="btn" [disabled]="comment.trim().length < 2 || busy()" (click)="submitReview()">{{ 'PRODUCT.SUBMIT_REVIEW' | translate }}</button>
          </div>
        }
      </section>
    } @else if (notFound()) {
      <div class="panel text-center space-y-4">
        <p>{{ 'PRODUCT.NOT_FOUND' | translate }}</p>
        <a routerLink="/catalogue" class="btn">{{ 'HOME.CTA' | translate }}</a>
      </div>
    } @else {
      <div class="grid md:grid-cols-2 gap-10" aria-busy="true"><div class="arch bg-chaux-2 aspect-4/5"></div><div></div></div>
    }
  </div>`,
})
export class ProductDetailComponent {
  private data = inject(DataService);
  auth = inject(AuthService);
  private cart = inject(CartService);

  id = input.required<string>();
  product = signal<Product | undefined>(undefined);
  notFound = signal(false);
  rating = computed(() => (this.product() ? ratingOf(this.product()!) : 0));
  categoryName = computed(() => this.data.category(this.product()?.category ?? '')?.name);
  qtyOptions = computed(() => Array.from({ length: Math.min(this.product()?.available ?? 0, 10) }, (_, i) => i + 1));
  reviewed = computed(() => !!this.product()?.reviews.some(r => r.userId === this.auth.user()?._id));

  qty = 1;
  added = signal(false);
  ratingValue = 5;
  comment = '';
  busy = signal(false);
  reviewError = signal('');

  constructor() {
    // Stock relu à chaque ouverture : la fiche montre toujours la quantité réellement disponible.
    effect(() => {
      const id = this.id();
      this.product.set(this.data.product(id));
      this.data.refreshProduct(id).then(p => this.product.set(p)).catch(() => { if (!this.product()) this.notFound.set(true); });
    });
  }

  canBuy() { const r = this.auth.role(); return r !== 'ADMIN' && r !== 'FOURNISSEUR'; }
  stars(n: number) { return '★'.repeat(n) + '☆'.repeat(5 - n); }

  add() {
    if (this.cart.add(this.product()!, this.qty)) { this.added.set(true); setTimeout(() => this.added.set(false), 3000); }
  }
  async submitReview() {
    this.busy.set(true); this.reviewError.set('');
    try {
      await this.data.addReview(this.id(), this.ratingValue, this.comment.trim());
      this.product.set(this.data.product(this.id()));
      this.comment = '';
    } catch (e) {
      this.reviewError.set((e as { status?: number }).status === 403 ? 'Seuls les clients ayant reçu ce produit peuvent laisser un avis.' : apiMessage(e));
    } finally { this.busy.set(false); }
  }
}
