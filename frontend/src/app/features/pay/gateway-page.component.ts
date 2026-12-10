import { Component, OnDestroy, computed, effect, inject, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { apiMessage } from '../../core/models';
import { environment } from '../../../environments/environment';

interface Session { id: string; merchant: string; orderRef: string; amount: number; currency: string; expiresAt: string; returnUrl: string; paid: boolean }

/**
 * Page hébergée de la passerelle SIMULÉE « Darna Pay ».
 * Elle appartient à la passerelle, pas à la boutique : le numéro de carte part directement
 * vers /api/gateway (module passerelle), qui n'en garde que les 4 derniers chiffres.
 * La boutique n'apprend le résultat que par la notification signée envoyée à son serveur.
 */
@Component({
  selector: 'app-gateway-page',
  standalone: true,
  imports: [FormsModule, DecimalPipe],
  host: { class: 'block min-h-[70vh] bg-[#EEF0F3]' },
  template: `
  <div class="max-w-md mx-auto px-4 py-10">
    <div class="flex items-center justify-between mb-5 text-sm">
      <span class="font-semibold text-[#2B3440]">Darna Pay</span>
      <span class="rounded-full bg-[#FFF3CD] text-[#6B5300] px-2.5 py-0.5 text-xs font-medium">Passerelle simulée · aucun argent réel</span>
    </div>

    @if (session(); as s) {
      <div class="bg-white rounded-2xl shadow-sm border border-[#D6DAE0] p-6 space-y-5">
        <div>
          <div class="text-sm text-[#5B6574]">{{ s.merchant }} · commande {{ s.orderRef }}</div>
          <div class="text-3xl font-semibold tabular-nums mt-1">{{ s.amount | number: '1.3-3' }} {{ s.currency }}</div>
          @if (remaining() > 0 && !s.paid) {
            <div class="text-xs text-[#5B6574] mt-1">Session valable encore <span class="tabular-nums">{{ countdown() }}</span></div>
          }
        </div>

        @if (s.paid || result() === 'SUCCEEDED') {
          <div class="rounded-lg bg-[#E3F4EA] text-[#1E6B45] px-4 py-3 text-sm" role="status">Paiement accepté. Retour vers la boutique…</div>
        } @else if (remaining() <= 0) {
          <div class="rounded-lg bg-[#FBE4E1] text-[#8A2C1F] px-4 py-3 text-sm">Session expirée.</div>
          <button class="w-full rounded-lg border border-[#D6DAE0] py-2.5 cursor-pointer" (click)="back()">Retour à la boutique</button>
        } @else {
          <form (ngSubmit)="pay()" class="space-y-4" autocomplete="off">
            <div>
              <label for="cc" class="block text-sm font-medium text-[#2B3440] mb-1">Numéro de carte</label>
              <input id="cc" name="cc" class="w-full border border-[#C9CED6] rounded-lg px-3 py-2.5 tabular-nums tracking-wider" dir="ltr"
                     inputmode="numeric" maxlength="23" placeholder="4242 4242 4242 4242" required [ngModel]="card()" (ngModelChange)="formatCard($event)">
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label for="exp" class="block text-sm font-medium text-[#2B3440] mb-1">Expiration (MM/AA)</label>
                <input id="exp" name="exp" class="w-full border border-[#C9CED6] rounded-lg px-3 py-2.5 tabular-nums" dir="ltr" maxlength="5" placeholder="12/30" required [(ngModel)]="expiry">
              </div>
              <div>
                <label for="cvc" class="block text-sm font-medium text-[#2B3440] mb-1">CVC</label>
                <input id="cvc" name="cvc" class="w-full border border-[#C9CED6] rounded-lg px-3 py-2.5 tabular-nums" dir="ltr" inputmode="numeric" maxlength="4" placeholder="123" required [(ngModel)]="cvc">
              </div>
            </div>
            <div>
              <label for="holder" class="block text-sm font-medium text-[#2B3440] mb-1">Titulaire</label>
              <input id="holder" name="holder" class="w-full border border-[#C9CED6] rounded-lg px-3 py-2.5" required [(ngModel)]="holder">
            </div>
            @if (dev) {
              <label class="flex items-center gap-2 text-xs text-[#5B6574]">
                <input type="checkbox" name="lost" [(ngModel)]="lost"> Test T12 : la passerelle « perd » la notification
              </label>
            }
            @if (message()) { <div class="rounded-lg bg-[#FBE4E1] text-[#8A2C1F] px-4 py-3 text-sm" role="alert">{{ message() }}</div> }
            <button type="submit" class="w-full rounded-lg bg-[#2B3440] text-white py-3 font-medium cursor-pointer disabled:opacity-50" [disabled]="busy()">
              {{ busy() ? 'Traitement…' : 'Payer ' + (s.amount | number: '1.3-3') + ' ' + s.currency }}
            </button>
            <button type="button" class="w-full text-sm text-[#5B6574] cursor-pointer" (click)="back()">Annuler et revenir à la boutique</button>
          </form>
          <div class="text-xs text-[#5B6574] border-t border-[#E3E6EA] pt-4 space-y-1">
            <div>Cartes d'essai : <span class="tabular-nums" dir="ltr">4242 4242 4242 4242</span> (acceptée), <span class="tabular-nums" dir="ltr">4000 0000 0000 0002</span> (refusée).</div>
            <div>N'utilisez jamais une vraie carte.</div>
          </div>
        }
      </div>
    } @else if (message()) {
      <div class="bg-white rounded-2xl border border-[#D6DAE0] p-6 text-sm">{{ message() }}</div>
    }
  </div>`,
})
export class GatewayPageComponent implements OnDestroy {
  private api = inject(ApiService);
  private router = inject(Router);
  sessionId = input.required<string>();
  session = signal<Session | null>(null);
  message = signal('');
  result = signal<'SUCCEEDED' | 'DECLINED' | null>(null);
  busy = signal(false);
  card = signal('');
  expiry = ''; cvc = ''; holder = ''; lost = false;
  dev = environment.showDemoAccounts;
  private now = signal(Date.now());
  private timer = setInterval(() => this.now.set(Date.now()), 1000);
  remaining = computed(() => (this.session() ? new Date(this.session()!.expiresAt).getTime() - this.now() : 1));
  countdown = computed(() => { const s = Math.max(0, Math.floor(this.remaining() / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; });

  constructor() {
    effect(() => {
      this.api.get<Session>(`/gateway/sessions/${this.sessionId()}`)
        .then(s => this.session.set(s))
        .catch(e => this.message.set(apiMessage(e, 'Passerelle indisponible.')));
    });
  }
  ngOnDestroy() { clearInterval(this.timer); }

  formatCard(v: string) { this.card.set(v.replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ')); }

  async pay() {
    if (this.busy()) return; // un seul envoi à la fois (double clic)
    this.busy.set(true); this.message.set('');
    try {
      const r = await this.api.post<{ status: 'SUCCEEDED' | 'DECLINED'; declineReason?: string; returnUrl: string }>(
        `/gateway/sessions/${this.sessionId()}/pay`,
        { cardNumber: this.card(), expiry: this.expiry.trim(), cvc: this.cvc.trim(), holder: this.holder.trim(), simulateLostNotification: this.lost || undefined },
      );
      this.result.set(r.status);
      this.card.set(''); this.cvc = '';
      if (r.status === 'SUCCEEDED') setTimeout(() => this.router.navigateByUrl(r.returnUrl), 900);
      else this.message.set(`Paiement refusé : ${r.declineReason}. Vous pouvez réessayer avec une autre carte.`);
    } catch (e) {
      this.message.set(apiMessage(e, 'Paiement impossible pour le moment.'));
    } finally {
      this.busy.set(false);
    }
  }
  back() { const s = this.session(); this.router.navigateByUrl(s?.returnUrl ?? '/orders'); }
}
