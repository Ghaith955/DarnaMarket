import { Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { STATUS_TONE } from '../../core/utils';

const TONES = {
  wait: 'bg-safran-wash text-ink',
  progress: 'bg-bleu-wash text-bleu-deep',
  done: 'bg-zellige-wash text-zellige',
  stop: 'bg-brique-wash text-brique',
  neutral: 'bg-chaux-2 text-ink-soft',
};

@Component({
  selector: 'app-status-badge',
  standalone: true,
  imports: [TranslatePipe],
  template: `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium whitespace-nowrap" [class]="cls()">
    <span class="w-1.5 h-1.5 rounded-full bg-current opacity-70" aria-hidden="true"></span>{{ 'STATUS.' + status() | translate }}</span>`,
})
export class StatusBadgeComponent {
  status = input.required<string>();
  cls = computed(() => TONES[STATUS_TONE[this.status()] ?? 'neutral']);
}
