import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService } from '../../core/services/api.service';
import { Order } from '../../core/models';
import { TndPipe } from '../../shared/tnd.pipe';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { AdminNavComponent } from './admin-nav.component';

interface Stats { clients: number; vendors: number; pendingVendors: number; products: number; pendingProducts: number; orders: number; toConfirm: number; revenue: number; statuses: Record<string, number> }

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [RouterLink, DatePipe, TranslatePipe, TndPipe, StatusBadgeComponent, AdminNavComponent],
  template: `
  <div class="page">
    <h1 class="h1">{{ 'NAV.ADMIN_SPACE' | translate }}</h1>
    <app-admin-nav />
    @if (s(); as s) {
      <div class="grid grid-cols-2 md:grid-cols-4 gap-px bg-line border border-line rounded-xl overflow-hidden mb-10">
        <div class="bg-white p-5"><div class="text-sm text-ink-mute">{{ 'ADMIN.STAT_REVENUE' | translate }}</div><div class="text-2xl font-semibold tabular-nums mt-1">{{ s.revenue | tnd }}</div></div>
        <a routerLink="/admin/orders" [queryParams]="{ status: 'TO_CONFIRM' }" class="bg-white p-5 hover:bg-chaux"><div class="text-sm text-ink-mute">{{ 'ADMIN.STAT_TO_CONFIRM' | translate }}</div><div class="text-2xl font-semibold mt-1" [class.text-safran]="s.toConfirm">{{ s.toConfirm }}</div></a>
        <a routerLink="/admin/products" class="bg-white p-5 hover:bg-chaux"><div class="text-sm text-ink-mute">{{ 'ADMIN.STAT_PENDING_PRODUCTS' | translate }}</div><div class="text-2xl font-semibold mt-1" [class.text-safran]="s.pendingProducts">{{ s.pendingProducts }}</div></a>
        <a routerLink="/admin/vendors" class="bg-white p-5 hover:bg-chaux"><div class="text-sm text-ink-mute">{{ 'ADMIN.STAT_PENDING_VENDORS' | translate }}</div><div class="text-2xl font-semibold mt-1" [class.text-safran]="s.pendingVendors">{{ s.pendingVendors }}</div></a>
        <div class="bg-white p-5"><div class="text-sm text-ink-mute">{{ 'ADMIN.STAT_ORDERS' | translate }}</div><div class="text-2xl font-semibold mt-1">{{ s.orders }}</div></div>
        <div class="bg-white p-5"><div class="text-sm text-ink-mute">{{ 'ADMIN.STAT_CLIENTS' | translate }}</div><div class="text-2xl font-semibold mt-1">{{ s.clients }}</div></div>
        <div class="bg-white p-5"><div class="text-sm text-ink-mute">{{ 'ADMIN.STAT_VENDORS' | translate }}</div><div class="text-2xl font-semibold mt-1">{{ s.vendors }}</div></div>
        <div class="bg-white p-5"><div class="text-sm text-ink-mute">{{ 'ADMIN.STAT_PRODUCTS' | translate }}</div><div class="text-2xl font-semibold mt-1">{{ s.products }}</div></div>
      </div>
    }

    <h2 class="h2">{{ 'ADMIN.RECENT_ORDERS' | translate }}</h2>
    <div class="card p-0 overflow-x-auto">
      <table class="tbl">
        <thead><tr><th>N°</th><th>{{ 'COMMON.DATE' | translate }}</th><th>{{ 'VENDOR.CUSTOMER' | translate }}</th><th>{{ 'CHECKOUT.PAYMENT' | translate }}</th><th>{{ 'COMMON.TOTAL' | translate }}</th><th>{{ 'COMMON.STATUS' | translate }}</th></tr></thead>
        <tbody>
          @for (o of recent(); track o._id) {
            <tr>
              <td><a [routerLink]="['/manage/orders', o._id]" class="link font-medium">{{ o.number }}</a></td>
              <td class="whitespace-nowrap">{{ o.createdAt | date: 'dd/MM HH:mm' }}</td>
              <td>{{ o.shipping.fullName }}</td>
              <td class="text-ink-soft">{{ ('PAY.' + o.paymentMethod) | translate }}</td>
              <td class="tabular-nums whitespace-nowrap">{{ o.total | tnd }}</td>
              <td><app-status-badge [status]="o.status" /></td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  </div>`,
})
export class AdminDashboardComponent implements OnInit {
  private api = inject(ApiService);
  s = signal<Stats | null>(null);
  recent = signal<Order[]>([]);
  async ngOnInit() {
    const [s, o] = await Promise.all([this.api.get<Stats>('/admin/stats'), this.api.get<Order[]>('/admin/orders')]);
    this.s.set(s); this.recent.set(o.slice(0, 8));
  }
}
