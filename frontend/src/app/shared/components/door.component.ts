import { Component } from '@angular/core';

/**
 * Porte tunisienne dessinée (bleu de Sidi Bou Saïd, clous en motif) : le motif signature de l'accueil.
 * Dessin vectoriel : aucune dépendance à une photo, net à toutes les tailles.
 */
@Component({
  selector: 'app-door',
  standalone: true,
  template: `
  <svg viewBox="0 0 300 420" class="w-full h-full" role="img" aria-label="Porte tunisienne bleue cloutée">
    <defs>
      <clipPath id="door-arch"><path d="M40 420V150a110 110 0 0 1 220 0v270Z"/></clipPath>
    </defs>
    <!-- mur chaulé et encadrement -->
    <path d="M16 420V146a134 134 0 0 1 268 0v274Z" fill="#ECEEE8"/>
    <path d="M28 420V148a122 122 0 0 1 244 0v272Z" fill="#B9822A" opacity=".18"/>
    <!-- vantail -->
    <path d="M40 420V150a110 110 0 0 1 220 0v270Z" fill="#1D4F91"/>
    <g clip-path="url(#door-arch)" fill="none" stroke="#F5F6F3" stroke-opacity=".9">
      <path d="M150 40v380" stroke-width="2"/>
      <path d="M58 420V156a92 92 0 0 1 184 0v264" stroke-width="1.5" stroke-opacity=".5"/>
    </g>
    <!-- clous : arche, losanges et colonnes -->
    <g fill="#F5F6F3">
      @for (s of arch; track $index) { <circle [attr.cx]="s[0]" [attr.cy]="s[1]" r="3.2"/> }
      @for (s of diamonds; track $index) { <circle [attr.cx]="s[0]" [attr.cy]="s[1]" r="3"/> }
      @for (y of columns; track y) {
        <circle cx="76" [attr.cy]="y" r="2.6"/><circle cx="224" [attr.cy]="y" r="2.6"/>
      }
    </g>
    <!-- petite porte (khoukha) et heurtoir -->
    <path d="M168 420V318a24 24 0 0 1 48 0v102" fill="none" stroke="#F5F6F3" stroke-width="2"/>
    <circle cx="204" cy="350" r="7" fill="none" stroke="#B9822A" stroke-width="3"/>
  </svg>`,
})
export class DoorComponent {
  arch = Array.from({ length: 13 }, (_, i) => {
    const a = Math.PI + (i * Math.PI) / 12;
    return [150 + 92 * Math.cos(a), 156 + 92 * Math.sin(a)];
  });
  diamonds = [[150, 150], [130, 175], [170, 175], [110, 200], [190, 200], [130, 225], [170, 225], [150, 250],
    [102, 290], [198, 290], [150, 290]].map(([x, y]) => [x, y]);
  columns = [196, 226, 256, 286, 316, 346, 376, 406];
}
