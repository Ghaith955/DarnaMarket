import { Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../core/services/auth.service';
import { apiMessage } from '../../core/models';

/** Mot de passe oublié (sans jeton) et nouveau mot de passe (avec ?token=…). */
@Component({
  selector: 'app-password',
  standalone: true,
  imports: [FormsModule, RouterLink, TranslatePipe],
  template: `
  <div class="max-w-md mx-auto px-4 py-12">
    @if (!resetMode()) {
      <h1 class="h1">{{ 'AUTH.FORGOT_TITLE' | translate }}</h1>
      @if (done()) {
        <div class="card space-y-3"><p>{{ 'AUTH.FORGOT_SENT' | translate }}</p>
          <p class="text-xs text-ink-mute">{{ 'AUTH.FORGOT_DEV' | translate }}</p>
          <a routerLink="/auth/login" class="link text-sm">{{ 'NAV.LOGIN' | translate }}</a></div>
      } @else {
        <form (ngSubmit)="sendLink()" class="card space-y-4">
          <p class="text-sm text-ink-soft">{{ 'AUTH.FORGOT_HELP' | translate }}</p>
          <div><label class="label" for="email">{{ 'COMMON.EMAIL' | translate }}</label>
            <input id="email" class="input" name="email" type="email" required dir="ltr" autocomplete="email" [(ngModel)]="email"></div>
          @if (error()) { <p class="notice-err" role="alert">{{ error() }}</p> }
          <button class="btn w-full" [disabled]="busy()">{{ 'AUTH.FORGOT_BTN' | translate }}</button>
        </form>
      }
    } @else {
      <h1 class="h1">{{ 'AUTH.RESET_TITLE' | translate }}</h1>
      @if (done()) {
        <div class="card space-y-3"><p>{{ 'AUTH.RESET_DONE' | translate }}</p><a routerLink="/auth/login" class="btn">{{ 'NAV.LOGIN' | translate }}</a></div>
      } @else {
        <form (ngSubmit)="reset()" class="card space-y-4">
          <div><label class="label" for="pw">{{ 'AUTH.NEW_PASSWORD' | translate }}</label>
            <input id="pw" class="input" name="pw" type="password" minlength="8" required autocomplete="new-password" [(ngModel)]="password">
            <p class="hint">{{ 'AUTH.PASSWORD_RULE' | translate }}</p></div>
          @if (error()) { <p class="notice-err" role="alert">{{ error() }}</p> }
          <button class="btn w-full" [disabled]="busy()">{{ 'COMMON.SAVE' | translate }}</button>
        </form>
      }
    }
  </div>`,
})
export class PasswordComponent {
  private auth = inject(AuthService);
  token = input<string>();
  resetMode = computed(() => !!this.token());
  email = ''; password = '';
  done = signal(false); busy = signal(false); error = signal('');

  async sendLink() {
    this.busy.set(true); this.error.set('');
    try { await this.auth.forgot(this.email); this.done.set(true); } catch (e) { this.error.set(apiMessage(e)); } finally { this.busy.set(false); }
  }
  async reset() {
    this.busy.set(true); this.error.set('');
    try { await this.auth.reset(this.token()!, this.password); this.done.set(true); } catch (e) { this.error.set(apiMessage(e)); } finally { this.busy.set(false); }
  }
}
