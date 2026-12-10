import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { DataService } from '../../core/services/data.service';
import { ProductCardComponent } from '../../shared/components/product-card.component';
import { DoorComponent } from '../../shared/components/door.component';
import { LocalizedPipe } from '../../shared/localized.pipe';
import { sized } from '../../shared/img';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, TranslatePipe, LocalizedPipe, ProductCardComponent, DoorComponent],
  template: `
  <section class="max-w-6xl mx-auto px-4 pt-10 md:pt-16 pb-14 grid md:grid-cols-[1.15fr_1fr] gap-10 items-end">
    <div class="space-y-6 pb-2">
      <h1 class="text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-tight leading-[1.04] max-w-[14ch]">{{ 'HOME.HERO_TITLE' | translate }}</h1>
      <p class="text-lg text-ink-soft max-w-[46ch] leading-relaxed">{{ 'HOME.HERO_SUB' | translate }}</p>
      <div class="flex flex-wrap gap-3">
        <a routerLink="/catalogue" class="btn px-5 py-3 min-h-11">{{ 'HOME.CTA' | translate }}</a>
        <a routerLink="/legal/livraison" class="btn-outline px-5 py-3 min-h-11">{{ 'HOME.CTA_SHIPPING' | translate }}</a>
      </div>
    </div>
    <div class="relative mx-auto w-full max-w-[16rem] md:max-w-sm">
      <app-door />
    </div>
  </section>

  <!-- Parcourir par pièce : une vraie photo de la pièce plutôt qu'une icône. -->
  <section class="max-w-6xl mx-auto px-4 py-10" aria-labelledby="rooms">
    <h2 id="rooms" class="text-xl font-semibold tracking-tight mb-5">{{ 'HOME.CATEGORIES' | translate }}</h2>
    <div class="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
      @for (r of rooms(); track r.cat._id) {
        <a [routerLink]="['/catalogue']" [queryParams]="{ category: r.cat._id }"
           class="group relative overflow-hidden rounded-2xl bg-chaux-2 aspect-4/5">
          @if (r.image) {
            <img [src]="r.image" alt="" width="360" height="450" loading="lazy" decoding="async"
                 class="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.04]">
          }
          <span class="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-ink/75 to-transparent" aria-hidden="true"></span>
          <span class="absolute bottom-3 start-3 end-3 text-white font-medium leading-tight">{{ r.cat.name | localized }}
            <span class="block text-xs font-normal opacity-80">{{ 'HOME.ROOM_COUNT' | translate: { count: r.count } }}</span></span>
        </a>
      }
    </div>
  </section>

  <section class="max-w-6xl mx-auto px-4 py-10">
    <div class="flex items-end justify-between mb-5 gap-4">
      <h2 class="text-xl font-semibold tracking-tight">{{ 'HOME.FEATURED' | translate }}</h2>
      <a routerLink="/catalogue" class="link text-sm">{{ 'HOME.SEE_ALL' | translate }}</a>
    </div>
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-x-4 sm:gap-x-5 gap-y-9">
      @for (p of featured(); track p._id) { <app-product-card [p]="p" /> }
    </div>
  </section>

  <!-- Comment ça marche : une vraie séquence, d'où la numérotation. -->
  <section class="bg-bleu text-chaux mt-10" aria-labelledby="how">
    <div class="max-w-6xl mx-auto px-4 py-14 grid md:grid-cols-[1fr_2fr] gap-10">
      <div>
        <h2 id="how" class="text-2xl font-semibold tracking-tight">{{ 'HOME.HOW_TITLE' | translate }}</h2>
        <p class="mt-3 text-chaux/80 max-w-[34ch]">{{ 'HOME.HOW_SUB' | translate }}</p>
      </div>
      <ol class="grid sm:grid-cols-3 gap-8">
        @for (s of steps; track s; let i = $index) {
          <li>
            <span class="inline-flex w-9 h-9 items-center justify-center rounded-full border border-chaux/40 text-sm tabular-nums" aria-hidden="true">{{ i + 1 }}</span>
            <h3 class="mt-3 font-medium">{{ 'HOME.STEP_' + s + '_T' | translate }}</h3>
            <p class="mt-1 text-sm text-chaux/75 leading-relaxed">{{ 'HOME.STEP_' + s + '_D' | translate }}</p>
          </li>
        }
      </ol>
    </div>
  </section>

  <section class="max-w-6xl mx-auto px-4 py-14 grid md:grid-cols-3 gap-8 text-sm" aria-label="Ateliers">
    @for (m of makers; track m) {
      <div class="border-t border-line pt-4">
        <div class="font-medium">{{ 'HOME.MAKER_' + m + '_T' | translate }}</div>
        <p class="text-ink-soft mt-1 leading-relaxed max-w-[40ch]">{{ 'HOME.MAKER_' + m + '_D' | translate }}</p>
      </div>
    }
  </section>`,
})
export class HomeComponent {
  data = inject(DataService);
  steps = [1, 2, 3];
  makers = ['SFAX', 'NABEUL', 'KAIROUAN'];
  featured = computed(() => this.data.approved().slice(0, 8));
  /** Pour chaque pièce : le nombre de produits et la photo du premier produit de la pièce (ou de ses sous-catégories). */
  rooms = computed(() => this.data.roots().map(cat => {
    const ids = new Set([cat._id, ...this.data.children(cat._id).map(c => c._id)]);
    const list = this.data.approved().filter(p => ids.has(p.category));
    return { cat, count: list.length, image: sized(list[0]?.images[0], 480) };
  }).filter(r => r.count > 0));
}
