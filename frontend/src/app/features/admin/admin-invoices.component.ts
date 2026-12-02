import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService } from '../../core/services/api.service';
import { InvoiceDoc } from '../../core/models';
import { TndPipe } from '../../shared/tnd.pipe';
import { AdminNavComponent } from './admin-nav.component';

/** Registre des factures et avoirs : contrôle de la numérotation continue et des totaux (S9). */
@Component({
  selector: 'app-admin-invoices',
  standalone: true,
  imports: [RouterLink, DatePipe, TranslatePipe, TndPipe, AdminNavComponent],
  template: `
  <div class="page">
    <h1 class="h1">{{ 'NAV.ADMIN_SPACE' | translate }}</h1>
    <app-admin-nav />
    <div class="mb-5" [class]="check().ok ? 'notice-ok' : 'notice-err'" role="status">{{ check().text }}</div>
    <div class="card p-0 overflow-x-auto">
      <table class="tbl">
        <thead><tr><th>N°</th><th>{{ 'COMMON.DATE' | translate }}</th><th>{{ 'INVOICE.ORDER' | translate }}</th><th>{{ 'VENDOR.CUSTOMER' | translate }}</th>
          <th class="text-end!">{{ 'INVOICE.HT' | translate }}</th><th class="text-end!">{{ 'INVOICE.VAT' | translate }}</th><th class="text-end!">{{ 'INVOICE.TTC' | translate }}</th></tr></thead>
        <tbody>
          @for (i of list(); track i._id) {
            <tr>
              <td><a [routerLink]="['/invoice', i._id]" class="link font-medium">{{ i.number }}</a></td>
              <td class="whitespace-nowrap">{{ i.createdAt | date: 'dd/MM/yyyy' }}</td>
              <td>{{ i.orderNumber }}</td>
              <td>{{ i.customer.name }}</td>
              <td class="text-end tabular-nums whitespace-nowrap">{{ i.totalHt | tnd }}</td>
              <td class="text-end tabular-nums whitespace-nowrap">{{ i.totalVat | tnd }}</td>
              <td class="text-end tabular-nums whitespace-nowrap">{{ i.kind === 'CREDIT_NOTE' ? '−' : '' }}{{ i.total | tnd }}</td>
            </tr>
          } @empty { <tr><td colspan="7" class="text-center text-ink-mute py-6">{{ 'ADMIN.NOTHING' | translate }}</td></tr> }
        </tbody>
      </table>
    </div>
  </div>`,
})
export class AdminInvoicesComponent implements OnInit {
  private api = inject(ApiService);
  list = signal<InvoiceDoc[]>([]);
  check = computed(() => {
    const l = this.list();
    const m = (n: number) => Math.round(n * 1000);
    const badTotal = l.find(i => m(i.totalHt) + m(i.totalVat) !== m(i.total));
    if (badTotal) return { ok: false, text: `${badTotal.number} : HT + TVA ≠ TTC` };
    for (const kind of ['INVOICE', 'CREDIT_NOTE']) {
      const n = l.filter(i => i.kind === kind).map(i => Number(i.number.split('-').pop())).sort((a, b) => a - b);
      const gap = n.findIndex((x, k) => k > 0 && x !== n[k - 1] + 1);
      if (gap > 0) return { ok: false, text: `Numérotation ${kind === 'INVOICE' ? 'des factures' : 'des avoirs'} : trou ou doublon après le n° ${n[gap - 1]}` };
    }
    const inv = l.filter(i => i.kind === 'INVOICE').length;
    return { ok: true, text: `${inv} facture(s), ${l.length - inv} avoir(s) : numérotation continue, HT + TVA = TTC sur chaque document.` };
  });
  async ngOnInit() { this.list.set(await this.api.get<InvoiceDoc[]>('/invoices')); }
}
