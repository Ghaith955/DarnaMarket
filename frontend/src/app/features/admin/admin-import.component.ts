import { Component, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService } from '../../core/services/api.service';
import { DataService } from '../../core/services/data.service';
import { apiMessage } from '../../core/models';
import { AdminNavComponent } from './admin-nav.component';

interface Report { lines: number; created: number; updated: number; rejected: { line: number; sku: string; reason: string }[]; totalStock: number; totalValueTnd: number; dryRun: boolean }

const TEMPLATE = 'sku;title_fr;title_en;title_ar;description_fr;price;vat_rate;stock;category_slug;brand;image_url;vendor_email\n'
  + 'DEC-COU-001;Coussin brodé Sejnane;Sejnane embroidered cushion;وسادة سجنان مطرزة;Coussin en lin brodé à la main;48,500;19;20;decoration;Sejnane Art;;nour.gharbi@darnamarket.tn\n';

/** Import CSV du catalogue (S13) : simulation d'abord, puis import réel avec rapport. */
@Component({
  selector: 'app-admin-import',
  standalone: true,
  imports: [TranslatePipe, AdminNavComponent],
  template: `
  <div class="page">
    <h1 class="h1">{{ 'NAV.ADMIN_SPACE' | translate }}</h1>
    <app-admin-nav />
    <div class="grid lg:grid-cols-[1fr_20rem] gap-8">
      <section class="space-y-4">
        <p class="text-sm text-ink-soft max-w-[70ch]">{{ 'IMPORT.HELP' | translate }}</p>
        <div class="flex flex-wrap gap-3 items-center">
          <label class="btn-outline cursor-pointer">
            {{ 'IMPORT.CHOOSE' | translate }}
            <input type="file" accept=".csv,text/csv" class="sr-only" (change)="onFile($event)">
          </label>
          <span class="text-sm text-ink-mute">{{ fileName() }}</span>
          <button class="link text-sm cursor-pointer ms-auto" (click)="downloadTemplate()">{{ 'IMPORT.TEMPLATE' | translate }}</button>
        </div>
        <div class="flex gap-3">
          <button class="btn-outline" [disabled]="!csv() || busy()" (click)="run(true)">{{ 'IMPORT.DRY' | translate }}</button>
          <button class="btn" [disabled]="!csv() || busy() || !dryDone()" (click)="run(false)">{{ 'IMPORT.RUN' | translate }}</button>
        </div>
        @if (error()) { <p class="notice-err" role="alert">{{ error() }}</p> }

        @if (report(); as r) {
          <div class="card space-y-4" role="status">
            <h2 class="font-semibold">{{ (r.dryRun ? 'IMPORT.REPORT_DRY' : 'IMPORT.REPORT') | translate }}</h2>
            <dl class="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
              <div><dt class="text-ink-mute">{{ 'IMPORT.LINES' | translate }}</dt><dd class="text-xl font-semibold">{{ r.lines }}</dd></div>
              <div><dt class="text-ink-mute">{{ 'IMPORT.CREATED' | translate }}</dt><dd class="text-xl font-semibold text-zellige">{{ r.created }}</dd></div>
              <div><dt class="text-ink-mute">{{ 'IMPORT.UPDATED' | translate }}</dt><dd class="text-xl font-semibold">{{ r.updated }}</dd></div>
              <div><dt class="text-ink-mute">{{ 'IMPORT.REJECTED' | translate }}</dt><dd class="text-xl font-semibold" [class.text-brique]="r.rejected.length">{{ r.rejected.length }}</dd></div>
              <div><dt class="text-ink-mute">{{ 'IMPORT.TOTAL_STOCK' | translate }}</dt><dd class="text-xl font-semibold tabular-nums">{{ r.totalStock }}</dd></div>
              <div><dt class="text-ink-mute">{{ 'IMPORT.TOTAL_VALUE' | translate }}</dt><dd class="text-xl font-semibold tabular-nums">{{ r.totalValueTnd }} DT</dd></div>
            </dl>
            @if (r.rejected.length) {
              <table class="tbl">
                <thead><tr><th>{{ 'IMPORT.LINE' | translate }}</th><th>SKU</th><th>{{ 'IMPORT.REASON' | translate }}</th></tr></thead>
                <tbody>@for (x of r.rejected; track x.line) { <tr><td>{{ x.line }}</td><td>{{ x.sku || '—' }}</td><td class="text-brique">{{ x.reason }}</td></tr> }</tbody>
              </table>
            }
          </div>
        }
      </section>
      <aside class="panel h-fit text-sm space-y-2">
        <h2 class="font-semibold">{{ 'IMPORT.COLUMNS' | translate }}</h2>
        <p class="text-ink-soft">{{ 'IMPORT.KEY' | translate }}</p>
        <ul class="text-xs text-ink-soft space-y-1" dir="ltr">
          <li>sku · title_fr · price · stock</li><li>category_slug · vendor_email</li>
          <li class="text-ink-mute">title_en · title_ar · description_fr · vat_rate · brand · image_url</li>
        </ul>
      </aside>
    </div>
  </div>`,
})
export class AdminImportComponent {
  private api = inject(ApiService);
  private data = inject(DataService);
  csv = signal(''); fileName = signal(''); report = signal<Report | null>(null);
  busy = signal(false); error = signal(''); dryDone = signal(false);

  async onFile(ev: Event) {
    const f = (ev.target as HTMLInputElement).files?.[0];
    if (!f) return;
    if (f.size > 2_000_000) { this.error.set('Fichier trop volumineux (2 Mo maximum).'); return; }
    this.csv.set(await f.text()); this.fileName.set(f.name); this.report.set(null); this.dryDone.set(false); this.error.set('');
  }
  async run(dryRun: boolean) {
    this.busy.set(true); this.error.set('');
    try {
      this.report.set(await this.api.post<Report>('/admin/import/products', { csv: this.csv(), dryRun }));
      if (dryRun) this.dryDone.set(true); else { this.dryDone.set(false); this.data.loadCatalog(); }
    } catch (e) { this.error.set(apiMessage(e)); } finally { this.busy.set(false); }
  }
  downloadTemplate() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + TEMPLATE], { type: 'text/csv;charset=utf-8' }));
    a.download = 'modele-import-produits.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }
}
