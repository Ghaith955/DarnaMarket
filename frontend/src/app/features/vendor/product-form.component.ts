import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { DataService } from '../../core/services/data.service';
import { L10n, apiMessage } from '../../core/models';
import { readImage } from '../../core/utils';
import { LocalizedPipe } from '../../shared/localized.pipe';

const MAX_IMAGES = 6;

@Component({
  selector: 'app-product-form',
  standalone: true,
  imports: [FormsModule, RouterLink, TranslatePipe, LocalizedPipe],
  template: `
  <div class="max-w-3xl mx-auto px-4 py-10">
    <a routerLink="/vendor/products" class="link text-sm">{{ 'VENDOR.MY_PRODUCTS' | translate }}</a>
    <h1 class="h1 mt-3">{{ (id() ? 'VENDOR.EDIT_PRODUCT' : 'VENDOR.ADD_PRODUCT') | translate }}</h1>
    <form class="space-y-8" (ngSubmit)="save()">
      <fieldset class="card space-y-5">
        @for (lang of langs; track lang.code) {
          <div class="grid gap-3" [class.border-t]="!$first" [class.border-line]="!$first" [class.pt-5]="!$first">
            <div class="text-sm font-medium text-bleu">{{ lang.label }}@if (lang.code === 'fr') { <span class="text-ink-mute font-normal"> — {{ 'VENDOR.REQUIRED' | translate }}</span> }</div>
            <div><label class="label" [for]="'t-' + lang.code">{{ 'VENDOR.FIELD_TITLE' | translate }}</label>
              <input [id]="'t-' + lang.code" [name]="'t-' + lang.code" class="input" [dir]="lang.code === 'ar' ? 'rtl' : 'ltr'" [(ngModel)]="title[lang.code]"></div>
            <div><label class="label" [for]="'d-' + lang.code">{{ 'VENDOR.FIELD_DESCRIPTION' | translate }}</label>
              <textarea [id]="'d-' + lang.code" [name]="'d-' + lang.code" class="input" rows="3" [dir]="lang.code === 'ar' ? 'rtl' : 'ltr'" [(ngModel)]="description[lang.code]"></textarea></div>
          </div>
        }
      </fieldset>

      <fieldset class="card grid sm:grid-cols-2 gap-4">
        <div><label class="label" for="price">{{ 'COMMON.PRICE' | translate }} (DT, TTC)</label>
          <input id="price" name="price" class="input tabular-nums" type="number" min="0.001" step="0.001" [(ngModel)]="price"></div>
        <div><label class="label" for="vat">{{ 'INVOICE.VAT' | translate }}</label>
          <select id="vat" name="vat" class="input" [(ngModel)]="vatRate">
            @for (r of [19, 13, 7, 0]; track r) { <option [ngValue]="r">{{ r }} %</option> }
          </select></div>
        <div><label class="label" for="stock">{{ 'COMMON.STOCK' | translate }}</label>
          <input id="stock" name="stock" class="input tabular-nums" type="number" min="0" step="1" [(ngModel)]="stock"></div>
        <div><label class="label" for="sku">{{ 'PRODUCT.SKU' | translate }}</label>
          <input id="sku" name="sku" class="input uppercase" maxlength="30" [(ngModel)]="sku" [placeholder]="'VENDOR.SKU_AUTO' | translate"></div>
        <div><label class="label" for="brand">{{ 'CATALOGUE.BRAND' | translate }}</label>
          <input id="brand" name="brand" class="input" [(ngModel)]="brand"></div>
        <div><label class="label" for="cat">{{ 'CATALOGUE.CATEGORY' | translate }}</label>
          <select id="cat" name="cat" class="input" [(ngModel)]="category">
            <option value="">—</option>
            @for (o of categoryOptions(); track o.cat._id) { <option [value]="o.cat._id">{{ o.indent ? '— ' : '' }}{{ o.cat.name | localized }}</option> }
          </select></div>
      </fieldset>

      <fieldset class="card space-y-3">
        <div class="label">{{ 'VENDOR.IMAGES' | translate }} ({{ images().length }}/{{ max }})</div>
        <label class="btn-outline cursor-pointer w-fit" [class.opacity-50]="images().length >= max">
          {{ 'VENDOR.ADD_IMAGES' | translate }}
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple class="sr-only" [disabled]="images().length >= max" (change)="onFiles($event)">
        </label>
        <p class="hint">{{ 'VENDOR.IMAGES_HINT' | translate }}</p>
        <div class="flex flex-wrap gap-3">
          @for (img of images(); track $index) {
            <div class="relative">
              <img [src]="img" alt="" class="w-24 h-28 object-cover rounded-lg border border-line">
              <button type="button" class="absolute -top-2 -end-2 w-6 h-6 rounded-full bg-brique text-white text-xs cursor-pointer" (click)="removeImage($index)" [attr.aria-label]="'COMMON.REMOVE' | translate">✕</button>
            </div>
          }
        </div>
      </fieldset>

      @if (error()) { <p class="notice-err" role="alert">{{ error() }}</p> }
      <p class="text-sm text-ink-mute">{{ 'VENDOR.REVIEW_NOTICE' | translate }}</p>
      <div class="flex gap-3">
        <button class="btn" [disabled]="busy()">{{ 'COMMON.SAVE' | translate }}</button>
        <a routerLink="/vendor/products" class="btn-outline">{{ 'COMMON.CANCEL' | translate }}</a>
      </div>
    </form>
  </div>`,
})
export class ProductFormComponent implements OnInit {
  private data = inject(DataService);
  private router = inject(Router);

  id = input<string>();
  max = MAX_IMAGES;
  langs = [{ code: 'fr' as const, label: 'Français' }, { code: 'en' as const, label: 'English' }, { code: 'ar' as const, label: 'العربية' }];
  title: L10n = { fr: '', en: '', ar: '' };
  description: L10n = { fr: '', en: '', ar: '' };
  price: number | null = null; stock = 0; vatRate = 19; brand = ''; category = ''; sku = '';
  images = signal<string[]>([]);
  error = signal(''); busy = signal(false);
  categoryOptions = computed(() =>
    this.data.roots().flatMap(r => [{ cat: r, indent: false }, ...this.data.children(r._id).map(c => ({ cat: c, indent: true }))]));

  async ngOnInit() {
    if (!this.id()) return;
    await this.data.loadMyProducts();
    const p = this.data.myProducts().find(x => x._id === this.id());
    if (!p) { this.router.navigate(['/vendor/products']); return; }
    this.title = { ...p.title }; this.description = { ...p.description };
    this.price = p.price; this.stock = p.stock; this.vatRate = p.vatRate; this.brand = p.brand; this.category = p.category; this.sku = p.sku;
    this.images.set([...p.images]);
  }

  async onFiles(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const files = Array.from(input.files ?? []).filter(f => /^image\/(jpeg|png|webp)$/.test(f.type));
    const added = await Promise.all(files.slice(0, MAX_IMAGES - this.images().length).map(f => readImage(f)));
    this.images.update(l => [...l, ...added]);
    input.value = '';
  }
  removeImage(i: number) { this.images.update(l => l.filter((_, idx) => idx !== i)); }

  async save() {
    if (this.title.fr.trim().length < 2 || !this.category || !this.price || this.price <= 0 || !this.images().length) {
      this.error.set('Renseignez au moins le titre en français, le prix, la catégorie et une image.');
      return;
    }
    this.busy.set(true); this.error.set('');
    const body = {
      sku: this.sku.trim() || undefined,
      title: { fr: this.title.fr.trim(), en: this.title.en.trim(), ar: this.title.ar.trim() },
      description: { fr: this.description.fr.trim() || this.title.fr.trim(), en: this.description.en.trim(), ar: this.description.ar.trim() },
      price: Number(this.price), vatRate: Number(this.vatRate), stock: Number(this.stock), brand: this.brand.trim(),
      category: this.category, images: this.images(),
    };
    try { await this.data.saveProduct(this.id(), body); this.router.navigate(['/vendor/products']); }
    catch (e) { this.error.set(apiMessage(e)); } finally { this.busy.set(false); }
  }
}
