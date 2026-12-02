import { Component, OnDestroy, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService } from '../../core/services/api.service';
import { Order } from '../../core/models';
import { TndPipe } from '../../shared/tnd.pipe';

/**
 * Retour depuis la passerelle. Cette page ne valide RIEN : elle affiche « en cours de vérification »
 * et relit le statut fixé par le serveur après la notification signée (fiche paiement, règle 3).
 */
@Component({
  selector: 'app-pay-return',
  standalone: true,
  imports: [RouterLink, TranslatePipe, TndPipe],
  template: `
  <div class="page max-w-lg text-center space-y-5 py-16">
    @if (order(); as o) {
      @if (o.status === 'PAID' || o.status === 'PREPARING' || o.status === 'SHIPPED' || o.status === 'DELIVERED') {
        <h1 class="text-2xl font-semibold">{{ 'PAYRETURN.PAID_TITLE' | translate }}</h1>
        <p class="text-ink-soft">{{ 'PAYRETURN.PAID_TEXT' | translate: { number: o.number, amount: (o.total | tnd) } }}</p>
      } @else if (o.status === 'VALIDATED') {
        <h1 class="text-2xl font-semibold">{{ 'PAYRETURN.CHECKING_TITLE' | translate }}</h1>
        <p class="text-ink-soft" role="status">{{ (o.payment.status === 'FAILED' ? 'PAYRETURN.DECLINED' : 'PAYRETURN.CHECKING_TEXT') | translate }}</p>
        @if (gaveUp()) { <p class="notice-warn text-start">{{ 'PAYRETURN.SLOW' | translate }}</p> }
      } @else {
        <h1 class="text-2xl font-semibold">{{ 'STATUS.' + o.status | translate }}</h1>
      }
      <a [routerLink]="['/orders', o._id]" class="btn">{{ 'PAYRETURN.SEE_ORDER' | translate }}</a>
    } @else {
      <p class="text-ink-mute" role="status">{{ 'PAYRETURN.CHECKING_TITLE' | translate }}</p>
    }
  </div>`,
})
export class PayReturnComponent implements OnDestroy {
  private api = inject(ApiService);
  orderId = input.required<string>();
  order = signal<Order | null>(null);
  gaveUp = signal(false);
  private tries = 0;
  private timer?: ReturnType<typeof setTimeout>;

  constructor() { effect(() => { this.tries = 0; this.poll(this.orderId()); }); }
  ngOnDestroy() { clearTimeout(this.timer); }

  private async poll(id: string) {
    try { this.order.set(await this.api.get<Order>(`/orders/${id}`)); } catch { /* réessai */ }
    const o = this.order();
    if (o && o.status === 'VALIDATED' && o.payment.status !== 'FAILED') {
      if (++this.tries < 15) this.timer = setTimeout(() => this.poll(id), 1500);
      else this.gaveUp.set(true);
    }
  }
}
