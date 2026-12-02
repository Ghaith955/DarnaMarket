import { Routes } from '@angular/router';

export const AUTH_ROUTES: Routes = [
  { path: 'login', loadComponent: () => import('./login.component').then(m => m.LoginComponent) },
  { path: 'register', loadComponent: () => import('./register.component').then(m => m.RegisterComponent) },
  { path: 'forgot', loadComponent: () => import('./password.component').then(m => m.PasswordComponent) },
  { path: 'reset', loadComponent: () => import('./password.component').then(m => m.PasswordComponent) },
  { path: '', pathMatch: 'full', redirectTo: 'login' },
];
