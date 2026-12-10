import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../core/services/auth.service';
import { apiCode, apiMessage } from '../../core/models';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink, TranslatePipe],
  template: `
  <div class="max-w-md mx-auto px-4 py-12">
    <h1 class="h1">{{ 'AUTH.REGISTER_TITLE' | translate }}</h1>
    @if (pending()) {
      <div class="card text-center space-y-4">
        <p>{{ 'AUTH.VENDOR_PENDING' | translate }}</p>
        <a routerLink="/auth/login" class="btn">{{ 'NAV.LOGIN' | translate }}</a>
      </div>
    } @else {
      <form (ngSubmit)="submit()" #f="ngForm" class="card space-y-4">
        <div><label class="label" for="name">{{ 'COMMON.NAME' | translate }}</label>
          <input id="name" class="input" name="name" required minlength="2" autocomplete="name" [(ngModel)]="name"></div>
        <div><label class="label" for="email">{{ 'COMMON.EMAIL' | translate }}</label>
          <input id="email" class="input" name="email" type="email" required autocomplete="email" dir="ltr" [(ngModel)]="email"></div>
        <div><label class="label" for="phone">{{ 'COMMON.PHONE' | translate }}</label>
          <input id="phone" class="input" name="phone" autocomplete="tel" dir="ltr" [(ngModel)]="phone"></div>
        <div><label class="label" for="password">{{ 'COMMON.PASSWORD' | translate }}</label>
          <input id="password" class="input" name="password" type="password" minlength="8" required autocomplete="new-password" [(ngModel)]="password">
          <p class="hint">{{ 'AUTH.PASSWORD_RULE' | translate }}</p></div>
        <div><label class="label" for="role">{{ 'AUTH.ACCOUNT_TYPE' | translate }}</label>
          <select id="role" class="input" name="role" [(ngModel)]="role">
            <option value="CLIENT">{{ 'ROLE.CLIENT' | translate }}</option>
            <option value="FOURNISSEUR">{{ 'ROLE.FOURNISSEUR' | translate }}</option>
          </select></div>
        @if (error()) { <p class="notice-err" role="alert">{{ error() }}</p> }
        <button class="btn w-full" type="submit" [disabled]="busy() || f.invalid">{{ 'AUTH.REGISTER_BTN' | translate }}</button>
        <p class="text-sm text-center text-ink-soft">{{ 'AUTH.HAVE_ACCOUNT' | translate }}
          <a routerLink="/auth/login" class="link font-medium">{{ 'NAV.LOGIN' | translate }}</a></p>
      </form>
    }
  </div>`,
})
export class RegisterComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  name = ''; email = ''; phone = ''; password = '';
  role: 'CLIENT' | 'FOURNISSEUR' = 'CLIENT';
  error = signal('');
  pending = signal(false);
  busy = signal(false);

  async submit() {
    this.busy.set(true); this.error.set('');
    try {
      const r = await this.auth.register({ name: this.name, email: this.email, phone: this.phone || undefined, password: this.password, role: this.role });
      if (r.pending) this.pending.set(true); else this.router.navigateByUrl('/');
    } catch (e) {
      this.error.set(apiCode(e) === 'EMAIL_EXISTS' ? 'Un compte existe déjà avec cet e-mail.' : apiMessage(e));
    } finally { this.busy.set(false); }
  }
}
