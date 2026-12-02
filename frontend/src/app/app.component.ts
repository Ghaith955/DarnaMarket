import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { NavbarComponent } from './shared/components/navbar.component';
import { FooterComponent } from './shared/components/footer.component';
import { LanguageService } from './core/services/language.service';
import { DataService } from './core/services/data.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent, FooterComponent, TranslatePipe],
  template: `
    <div class="min-h-screen flex flex-col">
      <a href="#main" class="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:start-2 btn z-50">{{ 'COMMON.SKIP' | translate }}</a>
      <div class="bg-ink text-chaux text-xs text-center px-4 py-1.5">{{ 'LEGAL.BANNER' | translate }}</div>
      <app-navbar />
      @if (data.loadError()) {
        <div class="notice-err rounded-none text-center">{{ 'COMMON.API_DOWN' | translate }}</div>
      }
      <main id="main" class="grow"><router-outlet /></main>
      <app-footer />
    </div>`,
})
export class AppComponent {
  private lang = inject(LanguageService); // initialise la langue et la direction (RTL)
  data = inject(DataService);
}
