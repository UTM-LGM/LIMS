import { Routes } from '@angular/router';
import { PublicLayout } from './layout/public-layout/public-layout';
import { CustomerLayout } from './layout/customer-layout/customer-layout';
import { authGuard, guestGuard, signedInGuard } from 'shared-ui';
import { Home } from './pages/home/home';

// Pages are lazy-loaded so heavy dependencies (e.g. country-state-city on the
// register page) stay out of the initial bundle.
export const routes: Routes = [
  {
    path: '',
    component: PublicLayout,
    children: [
      { path: '', component: Home },
      { path: 'about', loadComponent: () => import('./pages/about/about').then(m => m.About) },
      { path: 'products', loadComponent: () => import('./pages/products/products').then(m => m.Products) },
      { path: 'contact', loadComponent: () => import('./pages/contact/contact').then(m => m.Contact) },
      { path: 'register', loadComponent: () => import('./pages/register/register').then(m => m.Register) },
      { path: 'login', canActivate: [guestGuard], loadComponent: () => import('./pages/login/login').then(m => m.Login) },
      { path: 'forgot-password', loadComponent: () => import('./pages/forgot-password/forgot-password').then(m => m.ForgotPassword) },
      { path: 'change-password', canActivate: [signedInGuard], loadComponent: () => import('./pages/change-password/change-password').then(m => m.ChangePasswordPage) },
      { path: 'privacy', loadComponent: () => import('./pages/privacy/privacy').then(m => m.Privacy) },
      { path: 'terms', loadComponent: () => import('./pages/terms/terms').then(m => m.Terms) }
    ]
  },
  {
    path: 'portal',
    component: CustomerLayout,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'inquiry', pathMatch: 'full' },
      { path: 'inquiry', loadComponent: () => import('./pages/portal/inquiry/inquiry').then(m => m.Inquiry) },
      { path: 'registration', loadComponent: () => import('./pages/portal/registration/registration').then(m => m.Registration) },
      { path: 'payment', loadComponent: () => import('./pages/portal/payment/payment').then(m => m.Payment) },
      { path: 'status', loadComponent: () => import('./pages/portal/status/status').then(m => m.Status) },
      { path: 'dashboard', loadComponent: () => import('./pages/portal/dashboard/dashboard').then(m => m.Dashboard) }
    ]
  },
  { path: '**', redirectTo: '' }
];
