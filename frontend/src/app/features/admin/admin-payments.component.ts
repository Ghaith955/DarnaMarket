import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService } from '../../core/services/api.service';
import { apiMessage } from '../../core/models';
import { TndPipe } from '../../shared/tnd.pipe';
import { AdminNavComponent } from './admin-nav.component';

interface PayEvent { _id: string; eventId: string; orderNumber?: string; type?: string; amount?: number; currency?: string; outcome: string; detail?: string; source: string; createdAt: string }
interface Cash { date: string; rows: { _id: string; number: string; customer: string; due: number; collected: number; discrepancy: number }[]; totalDue: number; totalCollected: number; totalDiscrepancy: number }
interface Recon { checked: number; recovered: string[]; refundsRetried: number; gatewayDown: boolean; expired: number }

const OUTCOME_TONE: Record<string, string> = {
  ACCEPTED: 'text-zellige', RECONCILED: 'text-zellige', LATE_REACTIVATED: 'text-zellige',
  DUPLICATE: 'text-ink-mute', IGNORED_STATUS: 'text-ink-mute', DECLINED_RECORDED: 'text-ink-soft', LATE_REFUNDED: 'text-safran',
};

@Component({
  selector: 'app-admin-payments',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, TranslatePipe, TndPipe, AdminNavComponent],
  template: `
  <div class="page">
    <h1 class="h1">{{ 'NAV.ADMIN_SPACE' | translate }}</h1>
    <app-admin-nav />

    <div class="grid md:grid-cols-2 gap-6 mb-10">
      <section class="card space-y-3">
        <h2 class="font-semibold">{{ 'PAYADMIN.GATEWAY' | translate }}</h2>
        <p class="text-sm text-ink-soft">{{ 'PAYADMIN.GATEWAY_HELP' | translate }}</p>
        <div class="flex items-center gap-3">
          <span class="inline-flex items-center gap-2 text-sm font-medium" [class]="down() ? 'text-brique' : 'text-zellige'">
            <span class="w-2 h-2 rounded-full bg-current"></span>{{ (down() ? 'PAYADMIN.DOWN' : 'PAYADMIN.UP') | translate }}</span>
          <button class="btn-outline btn-sm ms-auto" (click)="toggle()">{{ (down() ? 'PAYADMIN.RESTORE' : 'PAYADMIN.BREAK') | translate }}</button>
        </div>
      </section>
      <section class="card space-y-3">
        <h2 class="font-semibold">{{ 'PAYADMIN.RECON' | translate }}</h2>
        <p class="text-sm text-ink-soft">{{ 'PAYADMIN.RECON_HELP' | translate }}</p>
        <button class="btn btn-sm" [disabled]="busy()" (click)="reconcile()">{{ 'PAYADMIN.RECON_RUN' | translate }}</button>
        @if (recon(); as r) {
          <p class="text-sm" role="status">{{ 'PAYADMIN.RECON_RESULT' | translate: { checked: r.checked, recovered: r.recovered.length, expired: r.expired, refunds: r.refundsRetried } }}
            @if (r.recovered.length) { <span class="block text-zellige">{{ r.recovered.join(', ') }}</span> }
            @if (r.gatewayDown) { <span class="block text-brique">{{ 'PAYADMIN.DOWN' | translate }}</span> }</p>
        }
      </section>
    </div>
    @if (error()) { <p class="notice-err mb-6">{{ error() }}</p> }

    <section class="mb-10">
      <div class="flex flex-wrap items-end gap-3 mb-3">
        <h2 class="text-lg font-semibold grow">{{ 'PAYADMIN.CASH' | translate }}</h2>
        <label class="sr-only" for="day">Date</label>
        <input id="day" type="date" class="input w-auto" [(ngModel)]="day" (ngModelChange)="loadCash()">
      </div>
      @if (cash(); as c) {
        <div class="card p-0 overflow-x-auto">
          <table class="tbl">
            <thead><tr><th>N°</th><th>{{ 'VENDOR.CUSTOMER' | translate }}</th><th class="text-end!">{{ 'PAYADMIN.DUE' | translate }}</th><th class="text-end!">{{ 'OPS.COLLECTED' | translate }}</th><th class="text-end!">{{ 'OPS.DISCREPANCY' | translate }}</th></tr></thead>
            <tbody>
              @for (r of c.rows; track r._id) {
                <tr><td><a [routerLink]="['/manage/orders', r._id]" class="link">{{ r.number }}</a></td><td>{{ r.customer }}</td>
                  <td class="text-end tabular-nums">{{ r.due | tnd }}</td><td class="text-end tabular-nums">{{ r.collected | tnd }}</td>
                  <td class="text-end tabular-nums" [class.text-brique]="r.discrepancy">{{ r.discrepancy ? (r.discrepancy | tnd: true) : '—' }}</td></tr>
              } @empty { <tr><td colspan="5" class="text-center text-ink-mute py-6">{{ 'PAYADMIN.NO_CASH' | translate }}</td></tr> }
            </tbody>
            @if (c.rows.length) {
              <tfoot><tr class="font-semibold"><td colspan="2" class="px-3 py-2">{{ 'COMMON.TOTAL' | translate }}</td>
                <td class="text-end tabular-nums px-3">{{ c.totalDue | tnd }}</td><td class="text-end tabular-nums px-3">{{ c.totalCollected | tnd }}</td>
                <td class="text-end tabular-nums px-3" [class.text-brique]="c.totalDiscrepancy">{{ c.totalDiscrepancy | tnd: true }}</td></tr></tfoot>
            }
          </table>
        </div>
      }
    </section>

    <section>
      <h2 class="text-lg font-semibold mb-1">{{ 'PAYADMIN.LOG' | translate }}</h2>
      <p class="text-sm text-ink-mute mb-3">{{ 'PAYADMIN.LOG_HELP' | translate }}</p>
      <div class="card p-0 overflow-x-auto">
        <table class="tbl">
          <thead><tr><th>{{ 'COMMON.DATE' | translate }}</th><th>{{ 'PAYADMIN.ORDER' | translate }}</th><th>{{ 'PAYADMIN.EVENT' | translate }}</th><th>{{ 'PAYADMIN.AMOUNT' | translate }}</th><th>{{ 'PAYADMIN.OUTCOME' | translate }}</th><th>{{ 'PAYADMIN.DETAIL' | translate }}</th></tr></thead>
          <tbody>
            @for (e of events(); track e._id) {
              <tr>
                <td class="whitespace-nowrap">{{ e.createdAt | date: 'dd/MM HH:mm:ss' }}</td>
                <td>{{ e.orderNumber ?? '—' }}</td>
                <td class="text-xs text-ink-soft">{{ e.type ?? '—' }}<div class="text-ink-mute truncate max-w-40" dir="ltr">{{ e.eventId }}</div></td>
                <td class="tabular-nums whitespace-nowrap">{{ e.amount != null ? (e.amount | tnd) : '—' }}</td>
                <td class="font-medium text-xs" [class]="tone(e.outcome)">{{ 'OUTCOME.' + e.outcome | translate }}</td>
                <td class="text-xs text-ink-soft">{{ e.detail }}</td>
              </tr>
            } @empty { <tr><td colspan="6" class="text-center text-ink-mute py-6">{{ 'ADMIN.NOTHING' | translate }}</td></tr> }
          </tbody>
        </table>
      </div>
    </section>
  </div>`,
})
export class AdminPaymentsComponent implements OnInit {
  private api = inject(ApiService);
  down = signal(false);
  events = signal<PayEvent[]>([]);
  cash = signal<Cash | null>(null);
  recon = signal<Recon | null>(null);
  busy = signal(false);
  error = signal('');
  day = new Date().toISOString().slice(0, 10);

  ngOnInit() { this.refresh(); this.loadCash(); }
  tone(o: string) { return OUTCOME_TONE[o] ?? 'text-brique'; }
  async refresh() {
    const [g, ev] = await Promise.all([this.api.get<{ down: boolean }>('/admin/gateway'), this.api.get<PayEvent[]>('/admin/payments/events')]);
    this.down.set(g.down); this.events.set(ev);
  }
  async loadCash() { this.cash.set(await this.api.get<Cash>(`/admin/cash-report?date=${this.day}`)); }
  async toggle() {
    try { const r = await this.api.put<{ down: boolean }>('/admin/gateway', { down: !this.down() }); this.down.set(r.down); } catch (e) { this.error.set(apiMessage(e)); }
  }
  async reconcile() {
    this.busy.set(true);
    try { this.recon.set(await this.api.post<Recon>('/admin/payments/reconcile')); await this.refresh(); } catch (e) { this.error.set(apiMessage(e)); } finally { this.busy.set(false); }
  }
}
