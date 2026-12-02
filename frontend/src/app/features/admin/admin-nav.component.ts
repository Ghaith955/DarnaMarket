import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-admin-nav',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, TranslatePipe],
  template: `
  <nav class="flex gap-1 overflow-x-auto border-b border-line mb-8 -mx-4 px-4 text-sm" aria-label="Administration">
    @for (l of links; track l.path) {
      <a [routerLink]="l.path" routerLinkActive="border-bleu text-ink font-medium" [routerLinkActiveOptions]="{ exact: l.path === '/admin' }"
         class="whitespace-nowrap px-3 py-2.5 border-b-2 border-transparent text-ink-soft hover:text-ink">{{ l.label | translate }}</a>
    }
  </nav>`,
})
export class AdminNavComponent {
  links = [
    { path: '/admin', label: 'ADMIN.DASHBOARD' },
    { path: '/admin/orders', label: 'ADMIN.ORDERS' },
    { path: '/admin/payments', label: 'ADMIN.PAYMENTS' },
    { path: '/admin/invoices', label: 'ADMIN.INVOICES' },
    { path: '/admin/products', label: 'ADMIN.PRODUCTS' },
    { path: '/admin/import', label: 'ADMIN.IMPORT' },
    { path: '/admin/vendors', label: 'ADMIN.VENDORS' },
    { path: '/admin/users', label: 'ADMIN.USERS' },
    { path: '/admin/categories', label: 'ADMIN.CATEGORIES' },
  ];
}
