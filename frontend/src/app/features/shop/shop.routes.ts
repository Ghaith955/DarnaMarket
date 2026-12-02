import { Routes } from '@angular/router';
import { authGuard } from '../../core/guards/auth.guard';
import { roleGuard } from '../../core/guards/role.guard';

const client = { canActivate: [authGuard, roleGuard], data: { roles: ['CLIENT'] } };

export const SHOP_ROUTES: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./home.component').then(m => m.HomeComponent) },
  { path: 'catalogue', loadComponent: () => import('./catalogue.component').then(m => m.CatalogueComponent) },
  { path: 'product/:id', loadComponent: () => import('./product-detail.component').then(m => m.ProductDetailComponent) },
  { path: 'cart', loadComponent: () => import('./cart.component').then(m => m.CartComponent) },
  { path: 'checkout', ...client, loadComponent: () => import('./checkout.component').then(m => m.CheckoutComponent) },
  { path: 'orders', ...client, loadComponent: () => import('./orders.component').then(m => m.OrdersComponent) },
  { path: 'orders/:id', canActivate: [authGuard], loadComponent: () => import('./order-detail.component').then(m => m.OrderDetailComponent) },
  { path: 'invoice/:id', canActivate: [authGuard], loadComponent: () => import('./invoice.component').then(m => m.InvoiceComponent) },
  { path: 'profile', canActivate: [authGuard], loadComponent: () => import('./profile.component').then(m => m.ProfileComponent) },
  { path: 'pay/return/:orderId', canActivate: [authGuard], loadComponent: () => import('../pay/pay-return.component').then(m => m.PayReturnComponent) },
  { path: 'pay/:sessionId', loadComponent: () => import('../pay/gateway-page.component').then(m => m.GatewayPageComponent) },
  { path: 'legal/:page', loadComponent: () => import('../legal/legal.component').then(m => m.LegalComponent) },
  { path: 'contact', loadComponent: () => import('../legal/contact.component').then(m => m.ContactComponent) },
];
