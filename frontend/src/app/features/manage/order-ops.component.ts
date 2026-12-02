import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { Order, apiMessage } from '../../core/models';
import { LocalizedPipe } from '../../shared/localized.pipe';
import { TndPipe } from '../../shared/tnd.pipe';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { OrderTimelineComponent } from '../../shared/components/order-timeline.component';

/**
 * Traitement d'une commande (admin, ou fournisseur concerné).
 * Seules les actions permises par le statut actuel sont proposées ; le serveur refuse les autres.
 */
@Component({
  selector: 'app-order-ops',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, TranslatePipe, LocalizedPipe, TndPipe, StatusBadgeComponent, OrderTimelineComponent],
  template: `
  <div class="page">
    <a [routerLink]="isAdmin() ? '/admin/orders' : '/vendor'" class="link text-sm">{{ 'OPS.BACK' | translate }}</a>
    @if (order(); as o) {
      <div class="flex flex-wrap items-center gap-3 mt-3 mb-6">
        <h1 class="text-2xl font-semibold tracking-tight">{{ o.number }}</h1>
        <app-status-badge [status]="o.status" />
        <span class="text-sm text-ink-mute">{{ ('PAY.' + o.paymentMethod) | translate }} · {{ ('PAYSTATUS.' + o.payment.status) | translate }}</span>
        <span class="ms-auto price text-lg">{{ o.total | tnd }}</span>
      </div>
      @if (o.riskFlags.length) {
        <div class="notice-warn mb-4">{{ 'OPS.RISK' | translate }} :
          @for (f of o.riskFlags; track f) { <span class="inline-block me-2 font-medium">{{ 'RISK.' + f | translate }}</span> }</div>
      }
      @if (message()) { <div class="notice-ok mb-4" role="status">{{ message() }}</div> }
      @if (error()) { <div class="notice-err mb-4" role="alert">{{ error() }}</div> }

      <div class="grid lg:grid-cols-[1fr_22rem] gap-8">
        <div class="space-y-8">
          @if (o.canOperate === false) {
            <p class="notice-info">{{ 'OPS.MIXED' | translate }}</p>
          } @else {
          <section class="card space-y-4">
            <h2 class="font-semibold">{{ 'OPS.NEXT_STEP' | translate }}</h2>

            @switch (o.status) {
              @case ('TO_CONFIRM') {
                <p class="text-sm text-ink-soft">{{ 'OPS.CALL_HELP' | translate: { done: unreachable(), max: 3 } }}</p>
                <input class="input" [(ngModel)]="note" [placeholder]="'OPS.CALL_NOTE' | translate" maxlength="300">
                <div class="flex flex-wrap gap-2">
                  <button class="btn" [disabled]="busy()" (click)="act('calls', { result: 'CONFIRMED', note })">{{ 'OPS.CALL_CONFIRMED' | translate }}</button>
                  <button class="btn-outline" [disabled]="busy()" (click)="act('calls', { result: 'UNREACHABLE', note })">{{ 'OPS.CALL_UNREACHABLE' | translate }}</button>
                  <button class="btn-danger" [disabled]="busy()" (click)="act('calls', { result: 'CANCELLED', note })">{{ 'OPS.CALL_CANCELLED' | translate }}</button>
                </div>
              }
              @case ('VALIDATED') {
                <p class="text-sm text-ink-soft">{{ 'OPS.WAIT_PAYMENT' | translate }} {{ o.expiresAt | date: 'HH:mm' }}.</p>
              }
              @case ('PAID') {
                <button class="btn" [disabled]="busy()" (click)="act('prepare')">{{ 'OPS.PREPARE' | translate }}</button>
              }
              @case ('PREPARING') {
                <p class="text-sm text-ink-soft">{{ 'OPS.PREPARE_HELP' | translate }}</p>
                <button class="btn" [disabled]="busy()" (click)="act('ship')">{{ 'OPS.SHIP' | translate }}</button>
              }
              @case ('SHIPPED') {
                @if (o.paymentMethod === 'CASH_ON_DELIVERY') {
                  <div class="grid sm:grid-cols-[1fr_auto] gap-3 items-end">
                    <div><label class="label" for="collected">{{ 'OPS.COLLECTED' | translate }}</label>
                      <input id="collected" class="input tabular-nums" type="number" step="0.001" min="0" [(ngModel)]="collected">
                      <p class="hint">{{ 'OPS.DUE' | translate }} {{ o.total | tnd }}</p></div>
                    <button class="btn" [disabled]="busy() || collected == null" (click)="act('deliver', { collected })">{{ 'OPS.DELIVER' | translate }}</button>
                  </div>
                } @else {
                  <button class="btn" [disabled]="busy()" (click)="act('deliver')">{{ 'OPS.DELIVER' | translate }}</button>
                }
                <div class="border-t border-line pt-4 flex flex-wrap gap-2 items-center">
                  <span class="text-sm text-ink-soft grow">{{ 'OPS.REFUSED_HELP' | translate }}</span>
                  <button class="btn-outline" [disabled]="busy()" (click)="act('return', { intact: true, reason: 'Refus ou absence à la livraison' })">{{ 'OPS.REFUSED' | translate }}</button>
                </div>
              }
              @case ('DELIVERED') {
                @if (isAdmin()) {
                  <p class="text-sm text-ink-soft">{{ 'OPS.RETURN_HELP' | translate }}</p>
                  @for (i of o.items; track i.productId) {
                    @if (i.quantity - i.returnedQty > 0) {
                      <div class="flex items-center gap-3 text-sm">
                        <span class="grow">{{ i.title | localized }}</span>
                        <select class="input w-20" [(ngModel)]="returns[i.productId]">
                          @for (n of range(i.quantity - i.returnedQty); track n) { <option [ngValue]="n">{{ n }}</option> }
                        </select>
                      </div>
                    }
                  }
                  <label class="flex items-center gap-2 text-sm"><input type="checkbox" [(ngModel)]="intact"> {{ 'OPS.INTACT' | translate }}</label>
                  <input class="input" [(ngModel)]="reason" [placeholder]="'OPS.REASON' | translate">
                  <button class="btn-outline" [disabled]="busy() || !hasReturns() || reason.trim().length < 2" (click)="partialReturn()">{{ 'OPS.DO_RETURN' | translate }}</button>
                } @else {
                  <p class="text-sm text-ink-soft">{{ 'OPS.DONE' | translate }}</p>
                }
              }
              @default { <p class="text-sm text-ink-soft">{{ 'OPS.CLOSED' | translate }}</p> }
            }

            @if (isAdmin() && ['TO_CONFIRM', 'VALIDATED', 'PAID', 'PREPARING'].includes(o.status)) {
              <div class="border-t border-line pt-4 flex flex-wrap gap-2 items-center">
                <span class="text-sm text-ink-soft grow">{{ (o.payment.status === 'PAID' ? 'OPS.CANCEL_REFUND' : 'OPS.CANCEL_HELP') | translate }}</span>
                <button class="btn-danger" [disabled]="busy()" (click)="cancel()">{{ 'ORDER.CANCEL' | translate }}</button>
              </div>
            }
          </section>
          }

          <section>
            <h2 class="h2">{{ 'ORDER.ITEMS' | translate }}</h2>
            <div class="card overflow-x-auto p-0">
              <table class="tbl">
                <thead><tr><th>{{ 'PRODUCT.SKU' | translate }}</th><th>{{ 'COMMON.NAME' | translate }}</th><th>{{ 'COMMON.QUANTITY' | translate }}</th><th>{{ 'COMMON.PRICE' | translate }}</th></tr></thead>
                <tbody>
                  @for (i of o.items; track i.productId) {
                    <tr><td class="text-xs text-ink-mute">{{ i.sku }}</td><td>{{ i.title | localized }}@if (i.returnedQty) { <span class="text-xs text-ink-mute"> ({{ 'ORDER.RETURNED_QTY' | translate: { count: i.returnedQty } }})</span> }</td>
                      <td class="tabular-nums">{{ i.quantity }}</td><td class="tabular-nums whitespace-nowrap">{{ i.price | tnd }}</td></tr>
                  }
                </tbody>
              </table>
            </div>
          </section>

          @if (o.calls.length) {
            <section>
              <h2 class="h2">{{ 'OPS.CALLS' | translate }}</h2>
              <ul class="text-sm space-y-1">
                @for (c of o.calls; track $index) { <li>{{ c.at | date: 'dd/MM HH:mm' }} — {{ 'CALL.' + c.result | translate }}@if (c.note) { · {{ c.note }} } <span class="text-ink-mute">({{ c.by }})</span></li> }
              </ul>
            </section>
          }
        </div>

        <aside class="space-y-6">
          <div class="panel text-sm space-y-1">
            <h2 class="font-semibold mb-2">{{ 'CHECKOUT.SHIPPING' | translate }}</h2>
            <div>{{ o.shipping.fullName }}</div>
            <div dir="ltr" class="text-start">{{ o.shipping.phone }}</div>
            <div class="text-ink-soft">{{ o.shipping.street }}, {{ o.shipping.zip }} {{ o.shipping.city }}</div>
          </div>
          <div class="panel text-sm space-y-1">
            <h2 class="font-semibold mb-2">{{ 'CHECKOUT.PAYMENT' | translate }}</h2>
            @if (o.payment.collected != null) { <div>{{ 'OPS.COLLECTED' | translate }} : {{ o.payment.collected | tnd }}</div> }
            @if (o.payment.discrepancy) { <div class="text-brique">{{ 'OPS.DISCREPANCY' | translate }} : {{ o.payment.discrepancy | tnd: true }}</div> }
            @if (o.payment.refunded) { <div>{{ 'ORDER.REFUNDED_AMOUNT' | translate }} {{ o.payment.refunded | tnd }}</div> }
            @if (o.payment.lastError) { <div class="text-ink-mute">{{ o.payment.lastError }}</div> }
          </div>
          @if (o.documents?.length && isAdmin()) {
            <div class="panel text-sm">
              <h2 class="font-semibold mb-2">{{ 'ORDER.DOCUMENTS' | translate }}</h2>
              @for (d of o.documents; track d._id) { <a [routerLink]="['/invoice', d._id]" class="link block">{{ d.number }} · {{ d.total | tnd }}</a> }
            </div>
          }
          <div>
            <h2 class="h2">{{ 'ORDER.HISTORY' | translate }}</h2>
            <app-order-timeline [history]="o.history" [showActor]="true" />
          </div>
        </aside>
      </div>
    } @else if (error()) { <div class="notice-err mt-4">{{ error() }}</div> }
  </div>`,
})
export class OrderOpsComponent {
  private api = inject(ApiService);
  private auth = inject(AuthService);
  id = input.required<string>();
  order = signal<Order | null>(null);
  error = signal(''); message = signal(''); busy = signal(false);
  isAdmin = computed(() => this.auth.role() === 'ADMIN');
  unreachable = computed(() => this.order()?.calls.filter(c => c.result === 'UNREACHABLE').length ?? 0);
  note = ''; collected: number | null = null; reason = ''; intact = true;
  returns: Record<string, number> = {};

  constructor() { effect(() => { this.load(this.id()); }); }
  range(n: number) { return Array.from({ length: n + 1 }, (_, i) => i); }
  hasReturns() { return Object.values(this.returns).some(n => n > 0); }

  async load(id: string) {
    try {
      const o = await this.api.get<Order>(`/orders/${id}`);
      this.order.set(o);
      this.collected = o.total;
      this.returns = Object.fromEntries(o.items.map(i => [i.productId, 0]));
    } catch (e) { this.error.set(apiMessage(e)); }
  }
  async act(path: string, body: unknown = {}) {
    this.busy.set(true); this.error.set(''); this.message.set('');
    try { await this.api.post(`/orders/${this.id()}/${path}`, body); this.note = ''; await this.load(this.id()); this.message.set('Commande mise à jour.'); }
    catch (e) { this.error.set(apiMessage(e)); } finally { this.busy.set(false); }
  }
  cancel() {
    const reason = prompt('Motif de l’annulation');
    if (reason !== null) this.act('cancel', { reason: reason.trim() || 'Annulée par la boutique' });
  }
  partialReturn() {
    const items = Object.entries(this.returns).filter(([, q]) => q > 0).map(([productId, quantity]) => ({ productId, quantity, intact: this.intact }));
    this.act('partial-return', { items, reason: this.reason.trim() }).then(() => { this.reason = ''; });
  }
}
