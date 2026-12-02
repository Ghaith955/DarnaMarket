import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService } from '../../core/services/api.service';
import { Order } from '../../core/models';
import { LocalizedPipe } from '../../shared/localized.pipe';
import { TndPipe } from '../../shared/tnd.pipe';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

interface VStats { products: number; pending: number; lowStock: number; orders: number; units: number; revenue: number }

@Component({
  selector: 'app-vendor-dashboard',
  standalone: true,
  imports: [RouterLink, DatePipe, TranslatePipe, LocalizedPipe, TndPipe, StatusBadgeComponent],
  template: `
  <div class="page">
    <div class="flex items-center justify-between mb-6 flex-wrap gap-3">
      <h1 class="h1 mb-0">{{ 'VENDOR.DASHBOARD' | translate }}</h1>
      <div class="flex gap-2">
        <a routerLink="/vendor/products" class="btn-outline">{{ 'VENDOR.MY_PRODUCTS' | translate }}</a>
        <a routerLink="/vendor/products/new" class="btn">{{ 'VENDOR.ADD_PRODUCT' | translate }}</a>
      </div>
    </div>

    @if (stats(); as s) {
      <div class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-px bg-line border border-line rounded-xl overflow-hidden mb-10">
        <div class="bg-white p-4"><div class="text-sm text-ink-mute">{{ 'VENDOR.STAT_PRODUCTS' | translate }}</div><div class="text-2xl font-semibold">{{ s.products }}</div></div>
        <div class="bg-white p-4"><div class="text-sm text-ink-mute">{{ 'VENDOR.STAT_PENDING' | translate }}</div><div class="text-2xl font-semibold">{{ s.pending }}</div></div>
        <div class="bg-white p-4"><div class="text-sm text-ink-mute">{{ 'VENDOR.STAT_LOW_STOCK' | translate }}</div><div class="text-2xl font-semibold" [class.text-brique]="s.lowStock">{{ s.lowStock }}</div></div>
        <div class="bg-white p-4"><div class="text-sm text-ink-mute">{{ 'VENDOR.STAT_ORDERS' | translate }}</div><div class="text-2xl font-semibold">{{ s.orders }}</div></div>
        <div class="bg-white p-4"><div class="text-sm text-ink-mute">{{ 'VENDOR.STAT_UNITS' | translate }}</div><div class="text-2xl font-semibold">{{ s.units }}</div></div>
        <div class="bg-white p-4"><div class="text-sm text-ink-mute">{{ 'VENDOR.STAT_REVENUE' | translate }}</div><div class="text-xl font-semibold tabular-nums">{{ s.revenue | tnd }}</div></div>
      </div>
    }

    <h2 class="h2">{{ 'VENDOR.ORDERS' | translate }}</h2>
    <div class="card p-0 overflow-x-auto">
      <table class="tbl">
        <thead><tr><th>N°</th><th>{{ 'COMMON.DATE' | translate }}</th><th>{{ 'VENDOR.CUSTOMER' | translate }}</th>
          <th>{{ 'VENDOR.ITEMS' | translate }}</th><th>{{ 'VENDOR.SUBTOTAL' | translate }}</th><th>{{ 'COMMON.STATUS' | translate }}</th></tr></thead>
        <tbody>
          @for (o of orders(); track o._id) {
            <tr>
              <td><a [routerLink]="['/manage/orders', o._id]" class="link font-medium">{{ o.number }}</a></td>
              <td class="whitespace-nowrap">{{ o.createdAt | date: 'dd/MM/yyyy' }}</td>
              <td>{{ o.shipping.fullName }}<div class="text-xs text-ink-mute">{{ o.shipping.city }}</div></td>
              <td>@for (i of o.items; track i.productId) { <div>{{ i.quantity }} × {{ i.title | localized }}</div> }</td>
              <td class="tabular-nums whitespace-nowrap">{{ o.subtotal | tnd }}</td>
              <td><app-status-badge [status]="o.status" /></td>
            </tr>
          } @empty {
            <tr><td colspan="6" class="text-center text-ink-mute py-8">{{ 'VENDOR.NO_ORDERS' | translate }}</td></tr>
          }
        </tbody>
      </table>
    </div>
  </div>`,
})
export class VendorDashboardComponent implements OnInit {
  private api = inject(ApiService);
  stats = signal<VStats | null>(null);
  orders = signal<Order[]>([]);
  async ngOnInit() {
    const [s, o] = await Promise.all([this.api.get<VStats>('/vendor/stats'), this.api.get<Order[]>('/vendor/orders')]);
    this.stats.set(s); this.orders.set(o);
  }
}
