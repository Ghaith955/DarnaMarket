import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { DataService } from '../../core/services/data.service';
import { ProductStatus, apiMessage } from '../../core/models';
import { LocalizedPipe } from '../../shared/localized.pipe';
import { TndPipe } from '../../shared/tnd.pipe';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { AdminNavComponent } from './admin-nav.component';

@Component({
  selector: 'app-admin-products',
  standalone: true,
  imports: [FormsModule, TranslatePipe, LocalizedPipe, TndPipe, StatusBadgeComponent, AdminNavComponent],
  template: `
  <div class="page">
    <h1 class="h1">{{ 'NAV.ADMIN_SPACE' | translate }}</h1>
    <app-admin-nav />
    <div class="flex flex-wrap items-center gap-3 mb-4">
      <label class="label mb-0" for="f">{{ 'COMMON.STATUS' | translate }}</label>
      <select id="f" class="input w-auto" [ngModel]="filter()" (ngModelChange)="filter.set($event)">
        <option value="">{{ 'COMMON.ALL' | translate }}</option>
        <option value="PENDING">{{ 'STATUS.PENDING' | translate }}</option>
        <option value="APPROVED">{{ 'STATUS.APPROVED' | translate }}</option>
        <option value="REJECTED">{{ 'STATUS.REJECTED' | translate }}</option>
      </select>
    </div>
    @if (error()) { <p class="notice-err mb-4">{{ error() }}</p> }
    <div class="card p-0 overflow-x-auto">
      <table class="tbl">
        <thead><tr><th></th><th>{{ 'COMMON.NAME' | translate }}</th><th>{{ 'ADMIN.VENDOR' | translate }}</th><th>{{ 'COMMON.PRICE' | translate }}</th>
          <th>{{ 'COMMON.STOCK' | translate }}</th><th>{{ 'COMMON.STATUS' | translate }}</th><th>{{ 'COMMON.ACTIONS' | translate }}</th></tr></thead>
        <tbody>
          @for (p of list(); track p._id) {
            <tr>
              <td><img [src]="p.images[0]" alt="" class="w-12 h-14 object-cover rounded bg-chaux-2"></td>
              <td class="max-w-64">{{ p.title | localized }}<div class="text-xs text-ink-mute">{{ p.sku }}</div></td>
              <td>{{ vendorName(p.vendor) }}</td>
              <td class="tabular-nums whitespace-nowrap">{{ p.price | tnd }}</td>
              <td class="tabular-nums">{{ p.stock }}@if (p.reserved) { <span class="text-xs text-ink-mute"> ({{ p.reserved }} {{ 'ADMIN.RESERVED' | translate }})</span> }</td>
              <td><app-status-badge [status]="p.status" />
                @if (p.rejectionReason) { <div class="text-xs text-brique mt-1">{{ p.rejectionReason }}</div> }</td>
              <td class="whitespace-nowrap">
                @if (p.status !== 'APPROVED') { <button class="btn btn-sm" (click)="set(p._id, 'APPROVED')">{{ 'ADMIN.APPROVE' | translate }}</button> }
                @if (p.status !== 'REJECTED') { <button class="btn-danger ms-2" (click)="reject(p._id)">{{ 'ADMIN.REJECT' | translate }}</button> }
              </td>
            </tr>
          } @empty { <tr><td colspan="7" class="text-center text-ink-mute py-8">{{ 'ADMIN.NOTHING' | translate }}</td></tr> }
        </tbody>
      </table>
    </div>
  </div>`,
})
export class AdminProductsComponent implements OnInit {
  data = inject(DataService);
  private tr = inject(TranslateService);
  filter = signal('PENDING');
  error = signal('');
  list = computed(() => this.data.allProducts().filter(p => !this.filter() || p.status === this.filter()));
  ngOnInit() { this.data.loadAllProducts(); this.data.loadUsers(); }
  vendorName(id: string) { return this.data.user(id)?.name ?? '—'; }
  async set(id: string, s: ProductStatus, reason?: string) {
    try { await this.data.setProductStatus(id, s, reason); this.error.set(''); } catch (e) { this.error.set(apiMessage(e)); }
  }
  reject(id: string) {
    const reason = prompt(this.tr.instant('ADMIN.REJECT_REASON'));
    if (reason?.trim()) this.set(id, 'REJECTED', reason.trim());
  }
}
