import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { DataService } from '../../core/services/data.service';
import { apiCode, apiMessage } from '../../core/models';
import { LocalizedPipe } from '../../shared/localized.pipe';
import { AdminNavComponent } from './admin-nav.component';

@Component({
  selector: 'app-admin-categories',
  standalone: true,
  imports: [FormsModule, TranslatePipe, LocalizedPipe, AdminNavComponent],
  template: `
  <div class="page">
    <h1 class="h1">{{ 'NAV.ADMIN_SPACE' | translate }}</h1>
    <app-admin-nav />
    <div class="grid lg:grid-cols-[1fr_20rem] gap-8">
      <div class="card space-y-5">
        @for (r of data.roots(); track r._id) {
          <div>
            <div class="flex items-center justify-between font-medium">
              <span>{{ r.name | localized }} <span class="text-xs text-ink-mute font-normal">{{ r.slug }}</span></span>
              <button class="btn-danger" (click)="remove(r._id)">{{ 'COMMON.DELETE' | translate }}</button>
            </div>
            <ul class="ms-5 mt-2 space-y-1 border-s border-line ps-3">
              @for (c of data.children(r._id); track c._id) {
                <li class="flex items-center justify-between text-sm">
                  <span>{{ c.name | localized }} <span class="text-xs text-ink-mute">{{ c.slug }}</span></span>
                  <button class="text-ink-mute hover:text-brique cursor-pointer text-xs" (click)="remove(c._id)">{{ 'COMMON.DELETE' | translate }}</button>
                </li>
              }
            </ul>
          </div>
        }
      </div>
      <form class="panel h-fit space-y-3" (ngSubmit)="add()">
        <h2 class="font-semibold">{{ 'ADMIN.ADD_CATEGORY' | translate }}</h2>
        <div><label class="label" for="fr">Français</label><input id="fr" name="fr" class="input" required [(ngModel)]="fr"></div>
        <div><label class="label" for="en">English</label><input id="en" name="en" class="input" [(ngModel)]="en"></div>
        <div><label class="label" for="ar">العربية</label><input id="ar" name="ar" class="input" dir="rtl" [(ngModel)]="ar"></div>
        <div>
          <label class="label" for="parent">{{ 'ADMIN.PARENT' | translate }}</label>
          <select id="parent" name="parent" class="input" [(ngModel)]="parent">
            <option value="">{{ 'ADMIN.MAIN_CATEGORY' | translate }}</option>
            @for (r of data.roots(); track r._id) { <option [value]="r._id">{{ r.name | localized }}</option> }
          </select>
        </div>
        @if (error()) { <p class="notice-err" role="alert">{{ error() }}</p> }
        <button class="btn w-full" [disabled]="fr.trim().length < 2">{{ 'COMMON.ADD' | translate }}</button>
      </form>
    </div>
  </div>`,
})
export class AdminCategoriesComponent {
  data = inject(DataService);
  private tr = inject(TranslateService);
  fr = ''; en = ''; ar = ''; parent = '';
  error = signal('');

  async add() {
    const slug = this.fr.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 40);
    try {
      await this.data.addCategory({ slug, name: { fr: this.fr.trim(), en: this.en.trim(), ar: this.ar.trim() }, parent: this.parent || null });
      this.fr = this.en = this.ar = ''; this.error.set('');
    } catch (e) { this.error.set(apiCode(e) === 'DUPLICATE' ? this.tr.instant('ADMIN.ERR_SLUG') : apiMessage(e)); }
  }
  async remove(id: string) {
    if (!confirm(this.tr.instant('COMMON.CONFIRM_DELETE'))) return;
    try { await this.data.deleteCategory(id); this.error.set(''); }
    catch (e) { this.error.set(apiCode(e) === 'CATEGORY_IN_USE' ? this.tr.instant('ADMIN.ERR_CATEGORY_USED') : apiMessage(e)); }
  }
}
