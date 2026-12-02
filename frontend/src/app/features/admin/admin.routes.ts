import { Routes } from '@angular/router';

export const ADMIN_ROUTES: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./admin-dashboard.component').then(m => m.AdminDashboardComponent) },
  { path: 'orders', loadComponent: () => import('./admin-orders.component').then(m => m.AdminOrdersComponent) },
  { path: 'payments', loadComponent: () => import('./admin-payments.component').then(m => m.AdminPaymentsComponent) },
  { path: 'invoices', loadComponent: () => import('./admin-invoices.component').then(m => m.AdminInvoicesComponent) },
  { path: 'import', loadComponent: () => import('./admin-import.component').then(m => m.AdminImportComponent) },
  { path: 'vendors', data: { role: 'FOURNISSEUR' }, loadComponent: () => import('./admin-users.component').then(m => m.AdminUsersComponent) },
  { path: 'users', data: { role: 'CLIENT' }, loadComponent: () => import('./admin-users.component').then(m => m.AdminUsersComponent) },
  { path: 'products', loadComponent: () => import('./admin-products.component').then(m => m.AdminProductsComponent) },
  { path: 'categories', loadComponent: () => import('./admin-categories.component').then(m => m.AdminCategoriesComponent) },
];
