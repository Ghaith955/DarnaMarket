import { Component, computed, inject, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Product, ratingOf } from '../../core/models';
import { CartService } from '../../core/services/cart.service';
import { AuthService } from '../../core/services/auth.service';
import { LocalizedPipe } from '../localized.pipe';
import { TndPipe } from '../tnd.pipe';
import { sized, srcset } from '../img';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [RouterLink, DecimalPipe, TranslatePipe, LocalizedPipe, TndPipe],
  template: `
  <article class="group flex flex-col h-full">
    <a [routerLink]="['/product', p()._id]" class="block relative overflow-hidden rounded-2xl bg-chaux-2 aspect-4/5" [attr.aria-label]="p().title | localized">
      <img [src]="src(0, 540)" [attr.srcset]="set(0)" sizes="(min-width: 1024px) 270px, (min-width: 640px) 45vw, 50vw"
           width="540" height="675" [alt]="p().title | localized" loading="lazy" decoding="async"
           class="absolute inset-0 w-full h-full object-cover transition-opacity duration-500">
      @if (p().images.length > 1) {
        <!-- Deuxième photo au survol (souris uniquement) : montre l'objet sous un autre angle. -->
        <img [src]="src(1, 540)" [attr.srcset]="set(1)" sizes="(min-width: 1024px) 270px, 50vw" width="540" height="675" alt="" aria-hidden="true"
             loading="lazy" decoding="async"
             class="absolute inset-0 w-full h-full object-cover opacity-0 transition-opacity duration-500 [@media(hover:hover)]:group-hover:opacity-100">
      }
      @if (p().available === 0) {
        <span class="absolute top-3 start-3 bg-white/95 text-ink text-xs font-medium rounded-full px-2.5 py-1 whitespace-nowrap">{{ 'SHOP.OUT_OF_STOCK' | translate }}</span>
      } @else if (p().available <= 3) {
        <span class="absolute top-3 start-3 bg-white/95 text-ink text-xs font-medium rounded-full px-2.5 py-1 whitespace-nowrap">{{ (p().available === 1 ? 'PRODUCT.LAST_ONE' : 'PRODUCT.BADGE_LEFT') | translate: { count: p().available } }}</span>
      }
    </a>
    <div class="pt-3 flex flex-col gap-1 grow">
      <div class="text-xs text-ink-mute">{{ p().brand }}</div>
      <a [routerLink]="['/product', p()._id]" class="font-medium leading-snug line-clamp-2 hover:text-bleu">{{ p().title | localized }}</a>
      @if (p().reviews.length) {
        <div class="text-xs text-ink-soft"><span class="text-safran" aria-hidden="true">★</span> {{ rating() | number: '1.1-1' }} · {{ p().reviews.length }} {{ 'PRODUCT.REVIEWS' | translate }}</div>
      }
      <div class="mt-auto pt-2 flex items-center justify-between gap-2">
        <span class="price text-[15px]">{{ p().price | tnd }}</span>
        @if (canBuy() && p().available > 0) {
          <button class="btn-outline min-h-11 px-3 text-sm" (click)="add()" [attr.aria-label]="('SHOP.ADD_TO_CART' | translate) + ' : ' + (p().title | localized)">
            <span aria-live="polite">{{ (added() ? 'SHOP.ADDED' : 'SHOP.ADD_SHORT') | translate }}</span>
          </button>
        }
      </div>
    </div>
  </article>`,
})
export class ProductCardComponent {
  p = input.required<Product>();
  private cart = inject(CartService);
  private auth = inject(AuthService);
  rating = computed(() => ratingOf(this.p()));
  added = signal(false);
  src(i: number, w: number) { return sized(this.p().images[i], w); }
  set(i: number) { return srcset(this.p().images[i], [360, 540, 720]); }
  canBuy() { const r = this.auth.role(); return r !== 'ADMIN' && r !== 'FOURNISSEUR'; }
  add() {
    if (this.cart.add(this.p())) { this.added.set(true); setTimeout(() => this.added.set(false), 1800); }
  }
}
