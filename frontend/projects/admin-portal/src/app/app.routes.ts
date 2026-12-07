import { Routes } from '@angular/router';
import { ChangePassword, authGuard, guestGuard, signedInGuard } from 'shared-ui';
import { AdminLayout } from './layout/admin-layout/admin-layout';
import { AdminLogin } from './pages/admin-login/admin-login';
import { AdminHome } from './pages/admin-home/admin-home';
import { AdminInquiry } from './pages/admin-inquiry/admin-inquiry';
import { AdminRegistration } from './pages/admin-registration/admin-registration';
import { AdminPayment } from './pages/admin-payment/admin-payment';
import { AdminStatus } from './pages/admin-status/admin-status';
import { AdminDashboard } from './pages/admin-dashboard/admin-dashboard';

export const routes: Routes = [
  { path: 'login', component: AdminLogin, canActivate: [guestGuard] },
  { path: 'change-password', component: ChangePassword, canActivate: [signedInGuard] },
  {
    path: '',
    component: AdminLayout,
    canActivate: [authGuard],
    children: [
      { path: '', component: AdminHome },
      { path: 'inquiry', component: AdminInquiry },
      { path: 'registration', component: AdminRegistration },
      { path: 'payment', component: AdminPayment },
      { path: 'status', component: AdminStatus },
      { path: 'dashboard', component: AdminDashboard }
    ]
  },
  { path: '**', redirectTo: '' }
];