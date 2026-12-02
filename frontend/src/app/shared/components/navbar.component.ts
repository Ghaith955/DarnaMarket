import { Component, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { filter } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { LanguageService } from '../../core/services/language.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, TranslatePipe],
  template: `
  <header class="bg-chaux/95 backdrop-blur border-b border-line sticky top-0 z-30">
    <div class="max-w-6xl mx-auto px-4 h-16 flex items-center gap-6">
      <a routerLink="/" class="flex items-center gap-2 shrink-0" aria-label="Darna Market">
        <svg width="22" height="26" viewBox="0 0 22 26" aria-hidden="true"><path d="M1 25V11a10 10 0 0 1 20 0v14" fill="none" stroke="#1D4F91" stroke-width="2.2"/><path d="M7 25v-9a4 4 0 0 1 8 0v9" fill="#1D4F91"/></svg>
        <span class="text-lg font-semibold tracking-tight">{{ 'APP.NAME' | translate }}</span>
      </a>

      <nav class="hidden md:flex items-center gap-5 text-sm text-ink-soft" aria-label="Principal">
        <a routerLink="/catalogue" routerLinkActive="text-ink font-medium">{{ 'NAV.CATALOGUE' | translate }}</a>
        @if (auth.role() === 'FOURNISSEUR') { <a routerLink="/vendor" routerLinkActive="text-ink font-medium">{{ 'NAV.VENDOR_SPACE' | translate }}</a> }
        @if (auth.role() === 'ADMIN') { <a routerLink="/admin" routerLinkActive="text-ink font-medium">{{ 'NAV.ADMIN_SPACE' | translate }}</a> }
        @if (auth.role() === 'CLIENT') { <a routerLink="/orders" routerLinkActive="text-ink font-medium">{{ 'NAV.ORDERS' | translate }}</a> }
      </nav>

      <div class="ms-auto flex items-center gap-3 text-sm">
        <label class="sr-only" for="lang">Langue</label>
        <select id="lang" class="bg-transparent border border-line rounded-md px-1.5 py-1 text-ink-soft"
                (change)="lang.setLang($any($event.target).value)">
          @for (l of lang.langs; track l.code) { <option [value]="l.code" [selected]="l.code === lang.current()">{{ l.short }}</option> }
        </select>

        @if (auth.role() !== 'ADMIN' && auth.role() !== 'FOURNISSEUR') {
          <a routerLink="/cart" class="relative p-1.5 rounded-md hover:bg-chaux-2" [attr.aria-label]="'NAV.CART' | translate">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>
            @if (cart.count() > 0) {
              <span class="absolute -top-0.5 -end-0.5 bg-safran text-white text-[11px] font-semibold rounded-full min-w-5 h-5 px-1 flex items-center justify-center">{{ cart.count() }}</span>
            }
          </a>
        }

        @if (auth.user(); as u) {
          <a routerLink="/profile" class="hidden sm:inline text-ink-soft hover:text-ink max-w-36 truncate">{{ u.name }}</a>
          <button class="btn-outline btn-sm hidden sm:inline-flex" (click)="auth.logout()">{{ 'NAV.LOGOUT' | translate }}</button>
        } @else {
          <a routerLink="/auth/login" class="hidden sm:inline text-ink-soft hover:text-ink">{{ 'NAV.LOGIN' | translate }}</a>
          <a routerLink="/auth/register" class="btn btn-sm hidden sm:inline-flex">{{ 'NAV.REGISTER' | translate }}</a>
        }

        <button class="md:hidden p-1.5 rounded-md hover:bg-chaux-2 cursor-pointer" (click)="open.set(!open())" [attr.aria-expanded]="open()" aria-controls="mobile-nav" aria-label="Menu">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            @if (open()) { <path d="M6 6l12 12M18 6 6 18"/> } @else { <path d="M4 7h16M4 12h16M4 17h16"/> }
          </svg>
        </button>
      </div>
    </div>

    @if (open()) {
      <nav id="mobile-nav" class="md:hidden border-t border-line bg-chaux px-4 py-3 flex flex-col gap-3 text-sm">
        <a routerLink="/catalogue">{{ 'NAV.CATALOGUE' | translate }}</a>
        @if (auth.role() === 'FOURNISSEUR') { <a routerLink="/vendor">{{ 'NAV.VENDOR_SPACE' | translate }}</a> }
        @if (auth.role() === 'ADMIN') { <a routerLink="/admin">{{ 'NAV.ADMIN_SPACE' | translate }}</a> }
        @if (auth.user(); as u) {
          @if (u.role === 'CLIENT') { <a routerLink="/orders">{{ 'NAV.ORDERS' | translate }}</a> }
          <a routerLink="/profile">{{ 'PROFILE.TITLE' | translate }}</a>
          <button class="text-start text-brique cursor-pointer" (click)="auth.logout()">{{ 'NAV.LOGOUT' | translate }}</button>
        } @else {
          <a routerLink="/auth/login">{{ 'NAV.LOGIN' | translate }}</a>
          <a routerLink="/auth/register">{{ 'NAV.REGISTER' | translate }}</a>
        }
      </nav>
    }
  </header>`,
})
export class NavbarComponent {
  auth = inject(AuthService);
  cart = inject(CartService);
  lang = inject(LanguageService);
  open = signal(false);
  constructor() {
    inject(Router).events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => this.open.set(false));
  }
}
