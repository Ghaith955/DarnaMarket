import { Component, effect, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService } from '../../core/services/api.service';
import { InvoiceDoc, apiMessage } from '../../core/models';
import { TndPipe } from '../../shared/tnd.pipe';

/** Facture ou avoir, imprimable. HT, TVA par taux et TTC, en dinars à 3 décimales. */
@Component({
  selector: 'app-invoice',
  standalone: true,
  imports: [DatePipe, TranslatePipe, TndPipe],
  template: `
  <div class="page max-w-3xl">
    @if (inv(); as i) {
      <div class="flex justify-end mb-4 no-print">
        <button class="btn-outline btn-sm" (click)="print()">{{ 'INVOICE.PRINT' | translate }}</button>
      </div>
      <article class="card space-y-8">
        <header class="flex flex-wrap justify-between gap-6">
          <div>
            <div class="text-xl font-semibold">Darna Market</div>
            <div class="text-sm text-ink-soft">5 Avenue Habib Bourguiba, 1000 Tunis</div>
            <div class="text-xs text-ink-mute">{{ 'LEGAL.PEDAGOGIC' | translate }}</div>
          </div>
          <div class="text-end">
            <div class="text-lg font-semibold">{{ (i.kind === 'INVOICE' ? 'INVOICE.INVOICE' : 'INVOICE.CREDIT_NOTE') | translate }} {{ i.number }}</div>
            <div class="text-sm text-ink-soft">{{ i.createdAt | date: 'dd/MM/yyyy' }} · {{ 'INVOICE.ORDER' | translate }} {{ i.orderNumber }}</div>
          </div>
        </header>

        <section class="text-sm">
          <div class="text-ink-mute mb-1">{{ 'INVOICE.BILLED_TO' | translate }}</div>
          <div class="font-medium">{{ i.customer.name }}</div>
          <div>{{ i.customer.address }}</div>
          <div dir="ltr" class="text-start">{{ i.customer.email }} · {{ i.customer.phone }}</div>
          @if (i.reason) { <div class="mt-2 text-ink-soft">{{ 'INVOICE.REASON' | translate }} : {{ i.reason }}</div> }
        </section>

        <div class="overflow-x-auto">
          <table class="tbl">
            <thead><tr>
              <th>{{ 'INVOICE.DESIGNATION' | translate }}</th><th class="text-end!">{{ 'COMMON.QUANTITY' | translate }}</th>
              <th class="text-end!">{{ 'INVOICE.UNIT_TTC' | translate }}</th><th class="text-end!">{{ 'INVOICE.VAT' | translate }}</th>
              <th class="text-end!">{{ 'INVOICE.HT' | translate }}</th><th class="text-end!">{{ 'INVOICE.TTC' | translate }}</th>
            </tr></thead>
            <tbody>
              @for (l of i.lines; track $index) {
                <tr>
                  <td>{{ l.label }}@if (l.sku) { <span class="block text-xs text-ink-mute">{{ l.sku }}</span> }</td>
                  <td class="text-end tabular-nums">{{ l.quantity }}</td>
                  <td class="text-end tabular-nums whitespace-nowrap">{{ l.unitTtc | tnd }}</td>
                  <td class="text-end tabular-nums">{{ l.vatRate }} %</td>
                  <td class="text-end tabular-nums whitespace-nowrap">{{ l.ht | tnd }}</td>
                  <td class="text-end tabular-nums whitespace-nowrap">{{ l.ttc | tnd }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <div class="grid sm:grid-cols-2 gap-6 items-start">
          <table class="tbl text-xs">
            <thead><tr><th>{{ 'INVOICE.RATE' | translate }}</th><th class="text-end!">{{ 'INVOICE.HT' | translate }}</th><th class="text-end!">{{ 'INVOICE.VAT' | translate }}</th><th class="text-end!">{{ 'INVOICE.TTC' | translate }}</th></tr></thead>
            <tbody>
              @for (r of i.rates; track r.rate) {
                <tr><td>{{ r.rate }} %</td><td class="text-end tabular-nums">{{ r.ht | tnd }}</td><td class="text-end tabular-nums">{{ r.vat | tnd }}</td><td class="text-end tabular-nums">{{ r.ttc | tnd }}</td></tr>
              }
            </tbody>
          </table>
          <dl class="text-sm space-y-1">
            <div class="flex justify-between"><dt>{{ 'INVOICE.TOTAL_HT' | translate }}</dt><dd class="tabular-nums">{{ i.totalHt | tnd }}</dd></div>
            <div class="flex justify-between"><dt>{{ 'INVOICE.TOTAL_VAT' | translate }}</dt><dd class="tabular-nums">{{ i.totalVat | tnd }}</dd></div>
            <div class="flex justify-between text-lg font-semibold border-t border-line pt-2"><dt>{{ 'INVOICE.TOTAL_TTC' | translate }}</dt><dd class="tabular-nums">{{ i.kind === 'CREDIT_NOTE' ? '−' : '' }}{{ i.total | tnd }}</dd></div>
          </dl>
        </div>
      </article>
    } @else if (error()) {
      <div class="notice-err">{{ error() }}</div>
    }
  </div>`,
})
export class InvoiceComponent {
  private api = inject(ApiService);
  id = input.required<string>();
  inv = signal<InvoiceDoc | null>(null);
  error = signal('');
  constructor() {
    effect(() => { this.api.get<InvoiceDoc>(`/invoices/${this.id()}`).then(i => this.inv.set(i)).catch(e => this.error.set(apiMessage(e))); });
  }
  print() { window.print(); }
}
