import { Component, OnDestroy, computed, effect, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService } from '../../core/services/api.service';
import { Order, apiMessage } from '../../core/models';
import { LocalizedPipe } from '../../shared/localized.pipe';
import { TndPipe } from '../../shared/tnd.pipe';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { OrderTimelineComponent } from '../../shared/components/order-timeline.component';

@Component({
  selector: 'app-order-detail',
  standalone: true,
  imports: [RouterLink, DatePipe, TranslatePipe, LocalizedPipe, TndPipe, StatusBadgeComponent, OrderTimelineComponent],
  template: `
  <div class="page max-w-4xl">
    <a routerLink="/orders" class="link text-sm">{{ 'ORDERS.TITLE' | translate }}</a>
    @if (order(); as o) {
      @if (placed()) {
        <div class="notice-ok mt-4" role="status">{{ (o.paymentMethod === 'CASH_ON_DELIVERY' ? 'ORDER.PLACED_COD' : 'ORDER.PLACED_CARD') | translate: { number: o.number } }}</div>
      }
      <div class="flex flex-wrap items-center gap-3 mt-4 mb-6">
        <h1 class="text-2xl md:text-3xl font-semibold tracking-tight">{{ o.number }}</h1>
        <app-status-badge [status]="o.status" />
        <span class="text-sm text-ink-mute ms-auto">{{ o.createdAt | date: 'dd/MM/yyyy HH:mm' }}</span>
      </div>

      @if (o.status === 'VALIDATED') {
        <div class="notice-warn mb-6 flex flex-wrap items-center gap-3">
          <span class="grow">
            {{ 'ORDER.AWAITING_PAYMENT' | translate }}
            @if (remaining() > 0) { <strong class="tabular-nums">{{ countdown() }}</strong> }
            @if (o.payment.status === 'FAILED') { <span class="block text-brique">{{ 'ORDER.LAST_DECLINED' | translate }}</span> }
          </span>
          @if (remaining() > 0) { <button class="btn btn-sm" [disabled]="busy()" (click)="retry()">{{ 'ORDER.PAY_NOW' | translate }}</button> }
        </div>
      }
      @if (o.status === 'TO_CONFIRM') { <div class="notice-info mb-6">{{ 'ORDER.TO_CONFIRM_HELP' | translate }}</div> }
      @if (o.status === 'EXPIRED') { <div class="notice-warn mb-6">{{ 'ORDER.EXPIRED_HELP' | translate }}</div> }
      @if (error()) { <div class="notice-err mb-6" role="alert">{{ error() }}</div> }

      <div class="grid md:grid-cols-[1fr_17rem] gap-8">
        <div class="space-y-8">
          <section>
            <h2 class="h2">{{ 'ORDER.ITEMS' | translate }}</h2>
            <ul class="divide-y divide-line border-y border-line">
              @for (i of o.items; track i.productId) {
                <li class="py-3 flex items-center gap-3 text-sm">
                  <img [src]="i.image" alt="" class="w-12 h-14 object-cover rounded-md bg-chaux-2">
                  <a [routerLink]="['/product', i.productId]" class="grow hover:text-bleu">{{ i.title | localized }}
                    @if (i.returnedQty) { <span class="block text-xs text-ink-mute">{{ 'ORDER.RETURNED_QTY' | translate: { count: i.returnedQty } }}</span> }
                  </a>
                  <span class="text-ink-mute whitespace-nowrap">{{ i.quantity }} × {{ i.price | tnd }}</span>
                </li>
              }
            </ul>
            <dl class="mt-3 space-y-1 text-sm max-w-xs ms-auto">
              <div class="flex justify-between"><dt class="text-ink-soft">{{ 'CHECKOUT.DELIVERY' | translate }}</dt><dd class="tabular-nums">{{ o.deliveryFee | tnd }}</dd></div>
              <div class="flex justify-between text-ink-mute text-xs"><dt>{{ 'INVOICE.HT' | translate }}</dt><dd class="tabular-nums">{{ o.totalHt | tnd }}</dd></div>
              <div class="flex justify-between text-ink-mute text-xs"><dt>{{ 'INVOICE.VAT' | translate }}</dt><dd class="tabular-nums">{{ o.totalVat | tnd }}</dd></div>
              <div class="flex justify-between font-semibold text-base border-t border-line pt-2"><dt>{{ 'CHECKOUT.TOTAL_TTC' | translate }}</dt><dd class="tabular-nums">{{ o.total | tnd }}</dd></div>
            </dl>
          </section>

          <section>
            <h2 class="h2">{{ 'ORDER.HISTORY' | translate }}</h2>
            <app-order-timeline [history]="o.history" />
          </section>
        </div>

        <aside class="space-y-6">
          <div class="panel space-y-1 text-sm">
            <h2 class="font-semibold mb-2">{{ 'CHECKOUT.SHIPPING' | translate }}</h2>
            <div>{{ o.shipping.fullName }}</div>
            <div dir="ltr" class="text-start">{{ o.shipping.phone }}</div>
            <div class="text-ink-soft">{{ o.shipping.street }}, {{ o.shipping.zip }} {{ o.shipping.city }}</div>
          </div>
          <div class="panel space-y-1 text-sm">
            <h2 class="font-semibold mb-2">{{ 'CHECKOUT.PAYMENT' | translate }}</h2>
            <div>{{ ('PAY.' + o.paymentMethod) | translate }}</div>
            <div class="text-ink-soft">{{ ('PAYSTATUS.' + o.payment.status) | translate }}</div>
            @if (o.payment.refunded) { <div class="text-ink-soft">{{ 'ORDER.REFUNDED_AMOUNT' | translate }} {{ o.payment.refunded | tnd }}</div> }
          </div>
          @if (o.documents?.length) {
            <div class="panel text-sm">
              <h2 class="font-semibold mb-2">{{ 'ORDER.DOCUMENTS' | translate }}</h2>
              <ul class="space-y-1">
                @for (d of o.documents; track d._id) {
                  <li><a [routerLink]="['/invoice', d._id]" class="link">{{ (d.kind === 'INVOICE' ? 'INVOICE.INVOICE' : 'INVOICE.CREDIT_NOTE') | translate }} {{ d.number }}</a></li>
                }
              </ul>
            </div>
          }
          @if (o.status === 'TO_CONFIRM' || o.status === 'VALIDATED') {
            <button class="btn-danger w-full" [disabled]="busy()" (click)="cancel()">{{ 'ORDER.CANCEL' | translate }}</button>
          }
        </aside>
      </div>
    } @else if (error()) {
      <div class="notice-err mt-4">{{ error() }}</div>
    }
  </div>`,
})
export class OrderDetailComponent implements OnDestroy {
  private api = inject(ApiService);
  private router = inject(Router);
  id = input.required<string>();
  placedParam = input<string>(undefined, { alias: 'placed' });
  placed = computed(() => this.placedParam() === '1');
  order = signal<Order | null>(null);
  error = signal('');
  busy = signal(false);
  private now = signal(Date.now());
  private timer = setInterval(() => this.now.set(Date.now()), 1000);
  remaining = computed(() => {
    const e = this.order()?.expiresAt;
    return e ? Math.max(0, new Date(e).getTime() - this.now()) : 0;
  });
  countdown = computed(() => {
    const s = Math.floor(this.remaining() / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });

  constructor() { effect(() => { this.load(this.id()); }); }
  ngOnDestroy() { clearInterval(this.timer); }

  async load(id: string) {
    try { this.order.set(await this.api.get<Order>(`/orders/${id}`)); this.error.set(''); } catch (e) { this.error.set(apiMessage(e)); }
  }
  async cancel() {
    if (!confirm('Annuler cette commande ? Le stock sera libéré.')) return;
    this.busy.set(true);
    try { await this.api.post(`/orders/${this.id()}/cancel`, { reason: 'Demande du client' }); await this.load(this.id()); }
    catch (e) { this.error.set(apiMessage(e)); } finally { this.busy.set(false); }
  }
  async retry() {
    this.busy.set(true);
    try { const r = await this.api.post<{ payUrl: string }>(`/orders/${this.id()}/pay`); this.router.navigateByUrl(r.payUrl); }
    catch (e) { this.error.set(apiMessage(e)); } finally { this.busy.set(false); }
  }
}
