import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../core/services/auth.service';
import { DEMO_ACCOUNTS } from '../../core/utils';
import { apiCode } from '../../core/models';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink, TranslatePipe],
  template: `
  <div class="max-w-md mx-auto px-4 py-12">
    <h1 class="h1">{{ 'AUTH.LOGIN_TITLE' | translate }}</h1>
    <form (ngSubmit)="submit()" class="card space-y-4">
      <div>
        <label class="label" for="email">{{ 'COMMON.EMAIL' | translate }}</label>
        <input id="email" class="input" name="email" type="email" autocomplete="email" required dir="ltr" [(ngModel)]="email">
      </div>
      <div>
        <div class="flex justify-between items-baseline">
          <label class="label" for="password">{{ 'COMMON.PASSWORD' | translate }}</label>
          <a routerLink="/auth/forgot" class="link text-xs">{{ 'AUTH.FORGOT' | translate }}</a>
        </div>
        <input id="password" class="input" name="password" type="password" autocomplete="current-password" required [(ngModel)]="password">
      </div>
      @if (error()) { <p class="notice-err" role="alert">{{ 'AUTH.ERR_' + error() | translate }}</p> }
      <button class="btn w-full" type="submit" [disabled]="busy()">{{ 'AUTH.LOGIN_BTN' | translate }}</button>
      <p class="text-sm text-center text-ink-soft">{{ 'AUTH.NO_ACCOUNT' | translate }}
        <a routerLink="/auth/register" class="link font-medium">{{ 'NAV.REGISTER' | translate }}</a></p>
    </form>

    @if (showDemo) {
      <div class="panel mt-6">
        <h2 class="font-medium mb-1">{{ 'AUTH.DEMO_TITLE' | translate }}</h2>
        <p class="text-xs text-ink-mute mb-3">{{ 'AUTH.DEMO_HINT' | translate }}</p>
        <div class="grid gap-2">
          @for (a of demo; track a.email) {
            <button type="button" class="text-start bg-white border border-line rounded-lg px-3 py-2 hover:border-bleu cursor-pointer" (click)="fill(a.email, a.password)">
              <span class="text-xs text-bleu">{{ 'ROLE.' + a.role | translate }}</span>
              <span class="block text-sm">{{ a.name }}</span>
            </button>
          }
        </div>
      </div>
    }
  </div>`,
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  returnUrl = input<string>();
  demo = DEMO_ACCOUNTS;
  showDemo = environment.showDemoAccounts;
  email = '';
  password = '';
  error = signal<string | null>(null);
  busy = signal(false);

  fill(email: string, password: string) { this.email = email; this.password = password; this.error.set(null); }

  async submit() {
    this.busy.set(true); this.error.set(null);
    try {
      const u = await this.auth.login(this.email, this.password);
      const back = this.returnUrl();
      const safe = back && back.startsWith('/') && !back.startsWith('//') ? back : null;
      this.router.navigateByUrl(u.role === 'CLIENT' ? (safe || '/') : this.auth.homeFor(u.role));
    } catch (e) {
      const code = apiCode(e);
      this.error.set(code === 'BLOCKED' || code === 'PENDING' || code === 'TOO_MANY_ATTEMPTS' ? code : 'INVALID');
    } finally { this.busy.set(false); }
  }
}
