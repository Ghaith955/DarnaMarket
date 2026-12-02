import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { CartService } from '../../core/services/cart.service';
import { AuthService } from '../../core/services/auth.service';
import { ApiService } from '../../core/services/api.service';
import { DataService } from '../../core/services/data.service';
import { Order, PaymentMethod, Quote, ShopConfig, Zone, apiCode, apiMessage } from '../../core/models';
import { newKey } from '../../core/utils';
import { LocalizedPipe } from '../../shared/localized.pipe';
import { TndPipe } from '../../shared/tnd.pipe';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [FormsModule, RouterLink, TranslatePipe, LocalizedPipe, TndPipe],
  template: `
  <div class="page">
    <h1 class="h1">{{ 'CHECKOUT.TITLE' | translate }}</h1>
    @if (cart.items().length) {
      <form (ngSubmit)="place()" #f="ngForm" class="grid lg:grid-cols-[1fr_22rem] gap-8" novalidate>
        <div class="space-y-8">
          <fieldset class="space-y-4">
            <legend class="h2">{{ 'CHECKOUT.SHIPPING' | translate }}</legend>
            <div class="grid sm:grid-cols-2 gap-4">
              <div><label class="label" for="fullName">{{ 'CHECKOUT.FULL_NAME' | translate }}</label>
                <input id="fullName" class="input" name="fullName" required minlength="2" autocomplete="name" [(ngModel)]="s.fullName"></div>
              <div><label class="label" for="phone">{{ 'COMMON.PHONE' | translate }}</label>
                <input id="phone" class="input" name="phone" required pattern="^\\+?[\\d\\s]{8,20}$" autocomplete="tel" inputmode="tel" dir="ltr" [(ngModel)]="s.phone" #phone="ngModel"
                       [attr.aria-invalid]="phone.invalid && (phone.touched || f.submitted)" aria-describedby="phone-err">
                @if (phone.invalid && (phone.touched || f.submitted)) { <p id="phone-err" class="text-xs text-brique mt-1">{{ 'CHECKOUT.ERR_PHONE' | translate }}</p> }</div>
            </div>
            <div><label class="label" for="street">{{ 'COMMON.ADDRESS' | translate }}</label>
              <input id="street" class="input" name="street" required minlength="3" autocomplete="street-address" [(ngModel)]="s.street"></div>
            <div class="grid sm:grid-cols-[1fr_8rem] gap-4">
              <div><label class="label" for="city">{{ 'COMMON.CITY' | translate }}</label>
                <input id="city" class="input" name="city" required autocomplete="address-level2" [(ngModel)]="s.city"></div>
              <div><label class="label" for="zip">{{ 'COMMON.ZIP' | translate }}</label>
                <input id="zip" class="input" name="zip" required pattern="^\\d{4}$" inputmode="numeric" maxlength="4" autocomplete="postal-code" [(ngModel)]="s.zip" #zip="ngModel"
                       [attr.aria-invalid]="zip.invalid && (zip.touched || f.submitted)" aria-describedby="zip-err">
                @if (zip.invalid && (zip.touched || f.submitted)) { <p id="zip-err" class="text-xs text-brique mt-1">{{ 'CHECKOUT.ERR_ZIP' | translate }}</p> }</div>
            </div>
            <div>
              <label class="label" for="zone">{{ 'CHECKOUT.ZONE' | translate }}</label>
              <select id="zone" class="input" name="zone" [(ngModel)]="zone" (ngModelChange)="requote()">
                @for (z of config()?.zones ?? []; track z.id) {
                  <option [value]="z.id">{{ z.label }} — {{ z.fee | tnd }}</option>
                }
              </select>
              @if (config(); as c) { <p class="hint">{{ 'CHECKOUT.FREE_FROM' | translate: { amount: (c.freeShippingFrom | tnd) } }}</p> }
            </div>
          </fieldset>

          <fieldset class="space-y-3">
            <legend class="h2">{{ 'CHECKOUT.PAYMENT' | translate }}</legend>
            <label class="flex gap-3 rounded-xl border p-4 cursor-pointer" [class]="payment === 'CASH_ON_DELIVERY' ? 'border-bleu bg-bleu-wash/40' : 'border-line bg-white'"
                   [class.opacity-50]="!quote()?.codAllowed">
              <input type="radio" name="pay" value="CASH_ON_DELIVERY" [(ngModel)]="payment" [disabled]="!quote()?.codAllowed" class="mt-1 accent-bleu">
              <span>
                <span class="font-medium block">{{ 'CHECKOUT.COD' | translate }}</span>
                <span class="text-sm text-ink-soft">{{ 'CHECKOUT.COD_HELP' | translate }}</span>
                @if (quote() && !quote()!.codAllowed) {
                  <span class="block text-sm text-brique mt-1">{{ (quote()!.codReason === 'ZONE' ? 'CHECKOUT.COD_NO_ZONE' : 'CHECKOUT.COD_MAX') | translate: { amount: (config()?.codMax | tnd) } }}</span>
                }
              </span>
            </label>
            <label class="flex gap-3 rounded-xl border p-4 cursor-pointer" [class]="payment === 'CARD' ? 'border-bleu bg-bleu-wash/40' : 'border-line bg-white'">
              <input type="radio" name="pay" value="CARD" [(ngModel)]="payment" class="mt-1 accent-bleu">
              <span>
                <span class="font-medium block">{{ 'CHECKOUT.CARD' | translate }}</span>
                <span class="text-sm text-ink-soft">{{ 'CHECKOUT.CARD_HELP' | translate: { minutes: config()?.cardExpiryMinutes ?? 15 } }}</span>
              </span>
            </label>
          </fieldset>

          @if (error()) { <div class="notice-err" role="alert">{{ error() }}</div> }
          @if (gatewayDown()) { <div class="notice-warn" role="alert">{{ 'CHECKOUT.GATEWAY_DOWN' | translate }}</div> }
        </div>

        <aside class="panel h-fit space-y-3 lg:sticky lg:top-24">
          <h2 class="font-semibold">{{ 'CHECKOUT.SUMMARY' | translate }}</h2>
          @for (i of cart.items(); track i.productId) {
            <div class="flex justify-between text-sm gap-3">
              <span class="text-ink-soft">{{ i.quantity }} × {{ i.title | localized }}</span>
              <span class="whitespace-nowrap tabular-nums">{{ i.price * i.quantity | tnd }}</span>
            </div>
          }
          @if (quote(); as q) {
            <div class="flex justify-between text-sm"><span class="text-ink-soft">{{ 'CHECKOUT.DELIVERY' | translate }}</span><span class="tabular-nums">{{ q.deliveryFee ? (q.deliveryFee | tnd) : ('CHECKOUT.FREE' | translate) }}</span></div>
            <div class="border-t border-line pt-3 space-y-1 text-xs text-ink-mute">
              <div class="flex justify-between"><span>{{ 'INVOICE.HT' | translate }}</span><span class="tabular-nums">{{ q.totalHt | tnd }}</span></div>
              @for (r of q.rates; track r.rate) {
                <div class="flex justify-between"><span>{{ 'INVOICE.VAT' | translate }} {{ r.rate }} %</span><span class="tabular-nums">{{ r.vat | tnd }}</span></div>
              }
            </div>
            <div class="border-t border-line pt-3 flex justify-between font-semibold text-lg">
              <span>{{ 'CHECKOUT.TOTAL_TTC' | translate }}</span><span class="tabular-nums">{{ q.total | tnd }}</span>
            </div>
          } @else if (quoteError()) {
            <p class="notice-err">{{ quoteError() }}</p>
          }
          <button class="btn w-full py-3" type="submit" [disabled]="busy() || !quote() || f.invalid">
            {{ (busy() ? 'CHECKOUT.PLACING' : payment === 'CARD' ? 'CHECKOUT.PLACE_CARD' : 'CHECKOUT.PLACE_COD') | translate }}
          </button>
          @if (f.invalid && f.submitted) { <p class="text-xs text-brique">{{ 'CHECKOUT.ERR_FORM' | translate }}</p> }
          <p class="text-xs text-ink-mute">{{ 'CHECKOUT.CGV_NOTE' | translate }} <a routerLink="/legal/cgv" class="link">{{ 'LEGAL.CGV' | translate }}</a></p>
        </aside>
      </form>
    } @else {
      <div class="panel text-center space-y-4 py-12">
        <p>{{ 'CART.EMPTY' | translate }}</p>
        <a routerLink="/catalogue" class="btn">{{ 'HOME.CTA' | translate }}</a>
      </div>
    }
  </div>`,
})
export class CheckoutComponent implements OnInit {
  cart = inject(CartService);
  private auth = inject(AuthService);
  private api = inject(ApiService);
  private data = inject(DataService);
  private router = inject(Router);

  config = signal<ShopConfig | null>(null);
  quote = signal<Quote | null>(null);
  quoteError = signal('');
  error = signal('');
  gatewayDown = signal(false);
  busy = signal(false);
  payment: PaymentMethod = 'CASH_ON_DELIVERY';
  zone: Zone = 'GRAND_TUNIS';
  /** Une clé par tentative : un double clic ou un renvoi réseau ne crée pas deux commandes. */
  private key = newKey();
  s = (() => {
    const u = this.auth.user();
    return { fullName: u?.name ?? '', phone: u?.phone ?? '', street: u?.address ?? '', city: u?.city ?? '', zip: '' };
  })();

  private items = () => this.cart.items().map(i => ({ productId: i.productId, quantity: i.quantity }));

  async ngOnInit() {
    this.config.set(await this.api.get<ShopConfig>('/orders/config'));
    await this.requote();
  }

  async requote() {
    if (!this.cart.items().length) return;
    this.quoteError.set('');
    try {
      const q = await this.api.post<Quote>('/orders/quote', { items: this.items(), zone: this.zone });
      this.quote.set(q);
      if (!q.codAllowed && this.payment === 'CASH_ON_DELIVERY') this.payment = 'CARD';
    } catch (e) {
      this.quote.set(null);
      this.quoteError.set(this.stockMessage(e));
    }
  }

  private stockMessage(e: unknown) {
    const err = e as { error?: { error?: string; details?: { title?: { fr: string }; available?: number } } };
    if (err.error?.error === 'OUT_OF_STOCK' || err.error?.error === 'UNAVAILABLE') {
      const d = err.error.details;
      return `${d?.title?.fr ?? 'Un article'} : ${d?.available != null ? `plus que ${d.available} disponible(s)` : 'indisponible'}. Ajustez votre panier.`;
    }
    return apiMessage(e);
  }

  async place() {
    if (this.busy()) return;
    this.busy.set(true); this.error.set(''); this.gatewayDown.set(false);
    try {
      const r = await this.api.post<{ order: Order; payUrl?: string }>('/orders',
        { items: this.items(), shipping: { ...this.s, zone: this.zone }, paymentMethod: this.payment },
        { 'Idempotency-Key': this.key });
      this.cart.clear();
      this.data.loadCatalog();
      if (r.payUrl) this.router.navigateByUrl(r.payUrl);
      else this.router.navigate(['/orders', r.order._id], { queryParams: { placed: 1 } });
    } catch (e) {
      const code = apiCode(e);
      if (code === 'GATEWAY_DOWN') {
        // Bascule : le panier est conservé, le paiement à la livraison reste possible.
        this.gatewayDown.set(true);
        if (this.quote()?.codAllowed) this.payment = 'CASH_ON_DELIVERY';
      } else {
        this.error.set(this.stockMessage(e));
      }
      // Erreur définitive : la prochaine tentative est une nouvelle commande.
      if ((e as { status?: number }).status && (e as { status: number }).status < 500 || code === 'GATEWAY_DOWN') this.key = newKey();
      await this.requote();
    } finally {
      this.busy.set(false);
    }
  }
}
