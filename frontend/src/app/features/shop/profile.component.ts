import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../core/services/auth.service';
import { apiMessage } from '../../core/models';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [FormsModule, TranslatePipe],
  template: `
  <div class="max-w-xl mx-auto px-4 py-10 space-y-8">
    <h1 class="h1 mb-0">{{ 'PROFILE.TITLE' | translate }}</h1>
    <form class="card space-y-4" (ngSubmit)="save()">
      <div><label class="label" for="email">{{ 'COMMON.EMAIL' | translate }}</label>
        <input id="email" class="input bg-chaux-2" [value]="email" disabled dir="ltr"></div>
      <div><label class="label" for="name">{{ 'COMMON.NAME' | translate }}</label>
        <input id="name" name="name" class="input" required [(ngModel)]="name"></div>
      <div><label class="label" for="phone">{{ 'COMMON.PHONE' | translate }}</label>
        <input id="phone" name="phone" class="input" dir="ltr" [(ngModel)]="phone"></div>
      <div><label class="label" for="address">{{ 'COMMON.ADDRESS' | translate }}</label>
        <input id="address" name="address" class="input" [(ngModel)]="address"></div>
      <div><label class="label" for="city">{{ 'COMMON.CITY' | translate }}</label>
        <input id="city" name="city" class="input" [(ngModel)]="city"></div>
      <button class="btn" [disabled]="busy()">{{ 'COMMON.SAVE' | translate }}</button>
      @if (saved()) { <span class="text-zellige text-sm ms-3" role="status">{{ 'PROFILE.SAVED' | translate }}</span> }
    </form>

    <form class="card space-y-4" (ngSubmit)="changePassword()">
      <h2 class="font-semibold">{{ 'PROFILE.PASSWORD' | translate }}</h2>
      <div><label class="label" for="cur">{{ 'PROFILE.CURRENT_PASSWORD' | translate }}</label>
        <input id="cur" name="cur" type="password" class="input" autocomplete="current-password" [(ngModel)]="current"></div>
      <div><label class="label" for="new">{{ 'AUTH.NEW_PASSWORD' | translate }}</label>
        <input id="new" name="new" type="password" class="input" minlength="8" autocomplete="new-password" [(ngModel)]="next">
        <p class="hint">{{ 'AUTH.PASSWORD_RULE' | translate }}</p></div>
      <button class="btn-outline" [disabled]="busy() || !current || !next">{{ 'PROFILE.CHANGE_PASSWORD' | translate }}</button>
      @if (pwSaved()) { <span class="text-zellige text-sm ms-3" role="status">{{ 'PROFILE.SAVED' | translate }}</span> }
    </form>
    @if (error()) { <p class="notice-err" role="alert">{{ error() }}</p> }
  </div>`,
})
export class ProfileComponent {
  private auth = inject(AuthService);
  private u = this.auth.user()!;
  email = this.u.email;
  name = this.u.name;
  phone = this.u.phone ?? '';
  address = this.u.address ?? '';
  city = this.u.city ?? '';
  current = ''; next = '';
  saved = signal(false); pwSaved = signal(false); busy = signal(false); error = signal('');

  async save() {
    this.busy.set(true); this.error.set('');
    try {
      await this.auth.updateProfile({ name: this.name.trim(), phone: this.phone, address: this.address, city: this.city });
      this.saved.set(true); setTimeout(() => this.saved.set(false), 2500);
    } catch (e) { this.error.set(apiMessage(e)); } finally { this.busy.set(false); }
  }
  async changePassword() {
    this.busy.set(true); this.error.set('');
    try {
      await this.auth.updateProfile({ currentPassword: this.current, newPassword: this.next });
      this.current = this.next = ''; this.pwSaved.set(true); setTimeout(() => this.pwSaved.set(false), 2500);
    } catch (e) { this.error.set(apiMessage(e)); } finally { this.busy.set(false); }
  }
}
