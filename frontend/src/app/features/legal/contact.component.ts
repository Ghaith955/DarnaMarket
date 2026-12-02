import { Component } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [TranslatePipe],
  template: `
  <div class="page max-w-3xl">
    <h1 class="h1">{{ 'LEGAL.CONTACT' | translate }}</h1>
    <div class="grid sm:grid-cols-2 gap-6">
      <div class="panel space-y-1 text-sm">
        <div class="font-medium">{{ 'CONTACT.SERVICE' | translate }}</div>
        <div dir="ltr" class="text-start">contact&#64;darnamarket.tn</div>
        <div dir="ltr" class="text-start">+216 71 123 456</div>
        <div class="text-ink-soft">{{ 'CONTACT.HOURS' | translate }}</div>
      </div>
      <div class="panel space-y-1 text-sm">
        <div class="font-medium">{{ 'CONTACT.ADDRESS' | translate }}</div>
        <div>5 Avenue Habib Bourguiba</div>
        <div>1000 Tunis</div>
      </div>
    </div>
    <p class="text-xs text-ink-mute mt-6">{{ 'LEGAL.PEDAGOGIC' | translate }}</p>
  </div>`,
})
export class ContactComponent {}
