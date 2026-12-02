import { Component, effect, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService } from '../../core/services/api.service';
import { Order, OrderStatus } from '../../core/models';
import { TndPipe } from '../../shared/tnd.pipe';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { AdminNavComponent } from './admin-nav.component';

const STATUSES: OrderStatus[] = ['TO_CONFIRM', 'VALIDATED', 'PAID', 'PREPARING', 'SHIPPED', 'DELIVERED', 'EXPIRED', 'CANCELLED', 'RETURNED', 'REFUNDED'];

@Component({
  selector: 'app-admin-orders',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, TranslatePipe, TndPipe, StatusBadgeComponent, AdminNavComponent],
  template: `
  <div class="page">
    <h1 class="h1">{{ 'NAV.ADMIN_SPACE' | translate }}</h1>
    <app-admin-nav />
    <div class="flex flex-wrap gap-2 mb-5" role="group" aria-label="Filtrer par statut">
      <button class="rounded-full border px-3 py-1 text-sm cursor-pointer" [class]="!filter() ? 'border-ink bg-ink text-chaux' : 'border-line bg-white'" (click)="setFilter('')">{{ 'COMMON.ALL' | translate }}</button>
      @for (s of statuses; track s) {
        <button class="rounded-full border px-3 py-1 text-sm cursor-pointer" [class]="filter() === s ? 'border-ink bg-ink text-chaux' : 'border-line bg-white'" (click)="setFilter(s)">{{ 'STATUS.' + s | translate }}</button>
      }
    </div>
    <div class="card p-0 overflow-x-auto">
      <table class="tbl">
        <thead><tr><th>N°</th><th>{{ 'COMMON.DATE' | translate }}</th><th>{{ 'VENDOR.CUSTOMER' | translate }}</th><th>{{ 'CHECKOUT.ZONE' | translate }}</th><th>{{ 'CHECKOUT.PAYMENT' | translate }}</th><th>{{ 'COMMON.TOTAL' | translate }}</th><th>{{ 'COMMON.STATUS' | translate }}</th></tr></thead>
        <tbody>
          @for (o of orders(); track o._id) {
            <tr>
              <td><a [routerLink]="['/manage/orders', o._id]" class="link font-medium">{{ o.number }}</a>
                @if (o.riskFlags.length) { <span class="ms-1 text-safran" title="Commande à surveiller" aria-label="Commande à surveiller">●</span> }</td>
              <td class="whitespace-nowrap">{{ o.createdAt | date: 'dd/MM HH:mm' }}</td>
              <td>{{ o.shipping.fullName }}<div class="text-xs text-ink-mute">{{ o.shipping.city }}</div></td>
              <td class="text-ink-soft text-xs">{{ 'ZONE.' + o.shipping.zone | translate }}</td>
              <td class="text-ink-soft">{{ ('PAY.' + o.paymentMethod) | translate }}<div class="text-xs">{{ ('PAYSTATUS.' + o.payment.status) | translate }}</div></td>
              <td class="tabular-nums whitespace-nowrap">{{ o.total | tnd }}</td>
              <td><app-status-badge [status]="o.status" /></td>
            </tr>
          } @empty {
            <tr><td colspan="7" class="text-center text-ink-mute py-8">{{ 'ADMIN.NOTHING' | translate }}</td></tr>
          }
        </tbody>
      </table>
    </div>
  </div>`,
})
export class AdminOrdersComponent {
  private api = inject(ApiService);
  private router = inject(Router);
  status = input<string>();
  statuses = STATUSES;
  filter = signal('');
  orders = signal<Order[]>([]);
  constructor() {
    effect(() => { this.filter.set(this.status() ?? ''); });
    effect(() => { const f = this.filter(); this.api.get<Order[]>(`/admin/orders${f ? `?status=${f}` : ''}`).then(o => this.orders.set(o)); });
  }
  setFilter(s: string) { this.router.navigate([], { queryParams: { status: s || null } }); this.filter.set(s); }
}
