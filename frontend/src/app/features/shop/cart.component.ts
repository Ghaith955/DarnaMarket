import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { CartService } from '../../core/services/cart.service';
import { AuthService } from '../../core/services/auth.service';
import { LocalizedPipe } from '../../shared/localized.pipe';
import { TndPipe } from '../../shared/tnd.pipe';
import { sized } from '../../shared/img';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [RouterLink, TranslatePipe, LocalizedPipe, TndPipe],
  template: `
  <div class="page">
    <h1 class="h1">{{ 'NAV.CART' | translate }}</h1>
    @if (cart.items().length) {
      <div class="grid lg:grid-cols-[1fr_20rem] gap-8">
        <ul class="divide-y divide-line border-y border-line">
          @for (i of cart.items(); track i.productId) {
            <li class="py-4 flex items-center gap-4">
              <img [src]="thumb(i.image)" alt="" width="80" height="100" class="w-20 h-25 object-cover rounded-lg bg-chaux-2 shrink-0">
              <div class="grow min-w-0">
                <a [routerLink]="['/product', i.productId]" class="font-medium hover:text-bleu line-clamp-2">{{ i.title | localized }}</a>
                <div class="text-sm text-ink-mute">{{ i.price | tnd }}</div>
                @if (cart.available(i.productId) === 0) {
                  <div class="text-xs text-brique mt-1">{{ 'SHOP.OUT_OF_STOCK' | translate }}</div>
                } @else if (i.quantity >= cart.available(i.productId)) {
                  <div class="text-xs text-ink-mute mt-1">{{ 'CART.MAX_REACHED' | translate: { count: cart.available(i.productId) } }}</div>
                }
                <div class="flex items-center gap-2 mt-2">
                  <button class="btn-outline min-w-11 min-h-11 px-0 text-lg" [disabled]="i.quantity <= 1" (click)="cart.setQty(i.productId, i.quantity - 1)" [attr.aria-label]="'CART.LESS' | translate">−</button>
                  <span class="w-6 text-center tabular-nums" aria-live="polite">{{ i.quantity }}</span>
                  <button class="btn-outline min-w-11 min-h-11 px-0 text-lg" [disabled]="i.quantity >= cart.available(i.productId)" (click)="cart.setQty(i.productId, i.quantity + 1)" [attr.aria-label]="'CART.MORE' | translate">+</button>
                  <button class="text-sm text-ink-mute hover:text-brique ms-3 min-h-11 px-1 cursor-pointer" (click)="cart.remove(i.productId)">{{ 'COMMON.REMOVE' | translate }}</button>
                </div>
              </div>
              <div class="price whitespace-nowrap">{{ i.price * i.quantity | tnd }}</div>
            </li>
          }
        </ul>
        <aside class="panel h-fit space-y-4">
          <div class="flex justify-between text-lg font-semibold">
            <span>{{ 'CART.SUBTOTAL' | translate }}</span><span class="tabular-nums">{{ cart.total() | tnd }}</span>
          </div>
          <p class="text-xs text-ink-mute">{{ 'CART.SHIPPING_NEXT' | translate }}</p>
          @if (auth.role() === 'CLIENT' || !auth.isLoggedIn()) {
            <a routerLink="/checkout" class="btn w-full">{{ (auth.isLoggedIn() ? 'CART.CHECKOUT' : 'CART.LOGIN_TO_ORDER') | translate }}</a>
          }
          <button class="btn-outline w-full" (click)="cart.clear()">{{ 'CART.CLEAR' | translate }}</button>
        </aside>
      </div>
    } @else {
      <div class="panel text-center space-y-4 py-12">
        <p>{{ 'CART.EMPTY' | translate }}</p>
        <a routerLink="/catalogue" class="btn">{{ 'HOME.CTA' | translate }}</a>
      </div>
    }
  </div>`,
})
export class CartComponent {
  cart = inject(CartService);
  auth = inject(AuthService);
  thumb = (u: string) => sized(u, 160);
}
