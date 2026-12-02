import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { DataService } from '../../core/services/data.service';
import { apiMessage } from '../../core/models';
import { LocalizedPipe } from '../../shared/localized.pipe';
import { TndPipe } from '../../shared/tnd.pipe';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-my-products',
  standalone: true,
  imports: [RouterLink, TranslatePipe, LocalizedPipe, TndPipe, StatusBadgeComponent],
  template: `
  <div class="page">
    <div class="flex items-center justify-between mb-6 flex-wrap gap-3">
      <h1 class="h1 mb-0">{{ 'VENDOR.MY_PRODUCTS' | translate }}</h1>
      <div class="flex gap-2">
        <a routerLink="/vendor" class="btn-outline">{{ 'VENDOR.DASHBOARD' | translate }}</a>
        <a routerLink="/vendor/products/new" class="btn">{{ 'VENDOR.ADD_PRODUCT' | translate }}</a>
      </div>
    </div>
    @if (error()) { <p class="notice-err mb-4" role="alert">{{ error() }}</p> }
    <div class="card p-0 overflow-x-auto">
      <table class="tbl">
        <thead><tr><th></th><th>{{ 'COMMON.NAME' | translate }}</th><th>{{ 'COMMON.PRICE' | translate }}</th>
          <th>{{ 'COMMON.STOCK' | translate }}</th><th>{{ 'COMMON.STATUS' | translate }}</th><th>{{ 'COMMON.ACTIONS' | translate }}</th></tr></thead>
        <tbody>
          @for (p of data.myProducts(); track p._id) {
            <tr>
              <td><img [src]="p.images[0]" alt="" class="w-12 h-14 object-cover rounded bg-chaux-2"></td>
              <td class="max-w-64">{{ p.title | localized }}<div class="text-xs text-ink-mute">{{ p.sku }} · {{ p.brand }}</div></td>
              <td class="tabular-nums whitespace-nowrap">{{ p.price | tnd }}</td>
              <td>
                <div class="flex items-center gap-1">
                  <button class="btn-outline btn-sm w-8 px-0" [disabled]="p.stock <= p.reserved" (click)="stock(p._id, p.stock - 1)" aria-label="−1">−</button>
                  <span class="w-8 text-center font-medium tabular-nums" [class.text-brique]="p.available <= 3">{{ p.stock }}</span>
                  <button class="btn-outline btn-sm w-8 px-0" (click)="stock(p._id, p.stock + 1)" aria-label="+1">+</button>
                </div>
                @if (p.reserved) { <div class="text-xs text-ink-mute mt-1">{{ p.reserved }} {{ 'ADMIN.RESERVED' | translate }}</div> }
              </td>
              <td><app-status-badge [status]="p.status" />
                @if (p.status === 'REJECTED' && p.rejectionReason) { <div class="text-xs text-brique mt-1">{{ p.rejectionReason }}</div> }</td>
              <td class="whitespace-nowrap">
                <a [routerLink]="['/vendor/products', p._id, 'edit']" class="btn-outline btn-sm">{{ 'COMMON.EDIT' | translate }}</a>
                <button class="btn-danger ms-2" (click)="remove(p._id)">{{ 'COMMON.DELETE' | translate }}</button>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="6" class="text-center text-ink-mute py-8">{{ 'VENDOR.NO_PRODUCTS' | translate }}</td></tr>
          }
        </tbody>
      </table>
    </div>
  </div>`,
})
export class MyProductsComponent implements OnInit {
  data = inject(DataService);
  private tr = inject(TranslateService);
  error = signal('');
  ngOnInit() { this.data.loadMyProducts(); }
  async stock(id: string, n: number) {
    try { await this.data.setStock(id, n); this.error.set(''); } catch (e) { this.error.set(apiMessage(e)); }
  }
  async remove(id: string) {
    if (!confirm(this.tr.instant('COMMON.CONFIRM_DELETE'))) return;
    try { await this.data.deleteProduct(id); this.error.set(''); } catch (e) { this.error.set(apiMessage(e)); }
  }
}
