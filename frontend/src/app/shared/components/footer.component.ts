import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink, TranslatePipe],
  template: `
  <footer class="border-t border-line mt-16">
    <div class="max-w-6xl mx-auto px-4 py-10 grid gap-8 sm:grid-cols-[1.4fr_1fr_1fr] text-sm">
      <div class="space-y-2 max-w-sm">
        <div class="font-semibold">{{ 'APP.NAME' | translate }}</div>
        <p class="text-ink-soft">{{ 'APP.TAGLINE' | translate }}</p>
        <p class="text-ink-mute text-xs">{{ 'LEGAL.PEDAGOGIC' | translate }}</p>
      </div>
      <nav class="flex flex-col gap-2 text-ink-soft" aria-label="Informations">
        <a routerLink="/legal/cgv" class="hover:text-ink">{{ 'LEGAL.CGV' | translate }}</a>
        <a routerLink="/legal/mentions" class="hover:text-ink">{{ 'LEGAL.MENTIONS' | translate }}</a>
        <a routerLink="/legal/confidentialite" class="hover:text-ink">{{ 'LEGAL.PRIVACY' | translate }}</a>
      </nav>
      <nav class="flex flex-col gap-2 text-ink-soft" aria-label="Aide">
        <a routerLink="/legal/livraison" class="hover:text-ink">{{ 'LEGAL.SHIPPING' | translate }}</a>
        <a routerLink="/contact" class="hover:text-ink">{{ 'LEGAL.CONTACT' | translate }}</a>
      </nav>
    </div>
    <div class="max-w-6xl mx-auto px-4 pb-8 text-xs text-ink-mute">© 2026 {{ 'APP.NAME' | translate }}</div>
  </footer>`,
})
export class FooterComponent {}
