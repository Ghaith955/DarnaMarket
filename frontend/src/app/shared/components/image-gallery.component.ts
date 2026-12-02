import { Component, effect, input, signal } from '@angular/core';
import { sized, srcset } from '../img';

/** Galerie : grande image en arche, miniatures (boutons 44 px+), flèches adaptées au RTL. */
@Component({
  selector: 'app-image-gallery',
  standalone: true,
  template: `
  <div class="space-y-3">
    <div class="relative bg-chaux-2 arch overflow-hidden aspect-4/5">
      @if (images().length) {
        <img [src]="big(selected())" [attr.srcset]="set(selected())" sizes="(min-width: 768px) 560px, 100vw"
             width="900" height="1125" [alt]="alt()" fetchpriority="high" class="w-full h-full object-cover">
      }
      @if (images().length > 1) {
        <button type="button" class="absolute top-1/2 -translate-y-1/2 start-3 w-11 h-11 rounded-full bg-white/90 shadow-sm cursor-pointer rtl:rotate-180 text-xl" (click)="go(-1)" aria-label="Photo précédente">‹</button>
        <button type="button" class="absolute top-1/2 -translate-y-1/2 end-3 w-11 h-11 rounded-full bg-white/90 shadow-sm cursor-pointer rtl:rotate-180 text-xl" (click)="go(1)" aria-label="Photo suivante">›</button>
        <span class="absolute bottom-3 end-3 text-xs bg-ink/70 text-white rounded-full px-2.5 py-0.5 tabular-nums" aria-live="polite">{{ selected() + 1 }} / {{ images().length }}</span>
      }
    </div>
    @if (images().length > 1) {
      <div class="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Photos du produit">
        @for (img of images(); track $index) {
          <button type="button" (click)="selected.set($index)" [attr.aria-label]="'Photo ' + ($index + 1)" [attr.aria-pressed]="$index === selected()"
                  class="shrink-0 w-16 h-20 rounded-lg overflow-hidden border-2 cursor-pointer transition-opacity"
                  [class]="$index === selected() ? 'border-bleu' : 'border-transparent opacity-60 hover:opacity-100'">
            <img [src]="thumb($index)" alt="" width="128" height="160" loading="lazy" class="w-full h-full object-cover">
          </button>
        }
      </div>
    }
  </div>`,
})
export class ImageGalleryComponent {
  images = input.required<string[]>();
  alt = input('');
  selected = signal(0);
  /** Autre produit (même composant réutilisé par le routeur) : revenir à la première photo. */
  private reset = effect(() => { this.images(); this.selected.set(0); }, { allowSignalWrites: true });
  big(i: number) { return sized(this.images()[i], 900); }
  set(i: number) { return srcset(this.images()[i], [540, 720, 900, 1200]); }
  thumb(i: number) { return sized(this.images()[i], 160); }
  go(step: number) {
    const n = this.images().length;
    this.selected.update(i => (i + step + n) % n);
  }
}
