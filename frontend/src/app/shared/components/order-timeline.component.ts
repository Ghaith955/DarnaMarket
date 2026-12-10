import { Component, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TranslatePipe } from '@ngx-translate/core';
import { OrderEvent } from '../../core/models';

/** Historique des changements de statut : la séquence réelle vécue par la commande. */
@Component({
  selector: 'app-order-timeline',
  standalone: true,
  imports: [DatePipe, TranslatePipe],
  template: `
  <ol class="relative border-s border-line ms-1.5 space-y-4">
    @for (h of history(); track $index; let last = $last) {
      <li class="ps-5 relative">
        <span class="absolute -start-[5px] top-1.5 w-2.5 h-2.5 rounded-full" [class]="last ? 'bg-bleu' : 'bg-line'" aria-hidden="true"></span>
        <div class="text-sm font-medium">{{ 'STATUS.' + h.to | translate }}</div>
        <div class="text-xs text-ink-mute">{{ h.at | date: 'dd/MM/yyyy HH:mm' }}@if (showActor()) { · {{ h.by }} }</div>
        @if (h.note) { <div class="text-sm text-ink-soft mt-0.5">{{ h.note }}</div> }
      </li>
    }
  </ol>`,
})
export class OrderTimelineComponent {
  history = input.required<OrderEvent[]>();
  showActor = input(false);
}
