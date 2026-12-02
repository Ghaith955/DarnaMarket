import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService } from '../../core/services/api.service';
import { Order } from '../../core/models';
import { TndPipe } from '../../shared/tnd.pipe';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-orders',
  standalone: true,
  imports: [RouterLink, DatePipe, TranslatePipe, TndPipe, StatusBadgeComponent],
  template: `
  <div class="page max-w-4xl">
    <h1 class="h1">{{ 'ORDERS.TITLE' | translate }}</h1>
    @if (loading()) {
      <p class="text-ink-mute">{{ 'COMMON.LOADING' | translate }}</p>
    } @else {
      <ul class="space-y-3">
        @for (o of orders(); track o._id) {
          <li>
            <a [routerLink]="['/orders', o._id]" class="card flex flex-wrap items-center gap-4 hover:border-ink-mute">
              <div class="flex -space-x-3 rtl:space-x-reverse shrink-0">
                @for (i of o.items.slice(0, 3); track i.productId) {
                  <img [src]="i.image" alt="" class="w-12 h-14 object-cover rounded-md border-2 border-white bg-chaux-2">
                }
              </div>
              <div class="grow min-w-40">
                <div class="font-medium">{{ o.number }}</div>
                <div class="text-sm text-ink-mute">{{ o.createdAt | date: 'dd/MM/yyyy HH:mm' }} · {{ ('PAY.' + o.paymentMethod) | translate }}</div>
              </div>
              <app-status-badge [status]="o.status" />
              <div class="price w-32 text-end">{{ o.total | tnd }}</div>
            </a>
          </li>
        } @empty {
          <li class="panel text-center space-y-4 py-12">
            <p>{{ 'ORDERS.EMPTY' | translate }}</p>
            <a routerLink="/catalogue" class="btn">{{ 'HOME.CTA' | translate }}</a>
          </li>
        }
      </ul>
    }
  </div>`,
})
export class OrdersComponent implements OnInit {
  private api = inject(ApiService);
  orders = signal<Order[]>([]);
  loading = signal(true);
  async ngOnInit() {
    try { this.orders.set(await this.api.get<Order[]>('/orders/mine')); } finally { this.loading.set(false); }
  }
}
