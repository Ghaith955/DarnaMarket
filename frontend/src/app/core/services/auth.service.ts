import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from './api.service';
import { Role, User } from '../models';

const TOKEN = 'darna_token';
const USER = 'darna_user';

/** Session : jeton JWT signé par l'API. L'utilisateur est relu au démarrage (un compte bloqué est déconnecté). */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private api = inject(ApiService);
  private router = inject(Router);
  private _token = signal<string | null>(localStorage.getItem(TOKEN));
  private _user = signal<User | null>(this.readUser());

  readonly user = this._user.asReadonly();
  readonly role = computed<Role | null>(() => this._user()?.role ?? null);
  readonly isLoggedIn = computed(() => !!this._user() && !!this._token());

  constructor() {
    // Différé : l'intercepteur JWT injecte ce service, il ne peut pas être appelé pendant sa construction.
    // Seul un refus explicite (401/403) efface la session ; une API momentanément injoignable ne déconnecte pas.
    queueMicrotask(() => {
      if (!this._token()) return;
      this.api.get<User>('/auth/me').then(u => this.setUser(u)).catch((e: { status?: number }) => {
        if (e?.status === 401 || e?.status === 403) this.clear();
      });
    });
  }

  get token() { return this._token(); }

  private readUser(): User | null {
    try { return JSON.parse(localStorage.getItem(USER) ?? 'null'); } catch { return null; }
  }
  private setUser(u: User) { this._user.set(u); localStorage.setItem(USER, JSON.stringify(u)); }
  private start(token: string, user: User) {
    this._token.set(token);
    localStorage.setItem(TOKEN, token);
    this.setUser(user);
  }
  private clear() {
    this._token.set(null); this._user.set(null);
    localStorage.removeItem(TOKEN); localStorage.removeItem(USER);
  }

  async login(email: string, password: string) {
    const r = await this.api.post<{ token: string; user: User }>('/auth/login', { email, password });
    this.start(r.token, r.user);
    return r.user;
  }
  async register(d: { name: string; email: string; password: string; phone?: string; role: 'CLIENT' | 'FOURNISSEUR' }) {
    const r = await this.api.post<{ token?: string; user?: User; pending?: boolean }>('/auth/register', d);
    if (r.token && r.user) this.start(r.token, r.user);
    return r;
  }
  async updateProfile(patch: Partial<User> & { currentPassword?: string; newPassword?: string }) {
    this.setUser(await this.api.patch<User>('/auth/me', patch));
  }
  forgot(email: string) { return this.api.post('/auth/forgot', { email }); }
  reset(token: string, password: string) { return this.api.post('/auth/reset', { token, password }); }

  logout() {
    this.clear();
    this.router.navigateByUrl('/');
  }
  homeFor(role: Role): string {
    return role === 'ADMIN' ? '/admin' : role === 'FOURNISSEUR' ? '/vendor' : '/';
  }
}
