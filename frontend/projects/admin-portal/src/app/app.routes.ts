import { Routes } from '@angular/router';
import { AdminLayout } from './layout/admin-layout/admin-layout';
import { AdminLogin } from './pages/admin-login/admin-login';
import { AdminHome } from './pages/admin-home/admin-home';

export const routes: Routes = [
  { path: 'login', component: AdminLogin },
  {
    path: '',
    component: AdminLayout,
    children: [
      { path: '', component: AdminHome },
      { path: 'inquiry', component: AdminHome },
      { path: 'registration', component: AdminHome },
      { path: 'payment', component: AdminHome },
      { path: 'status', component: AdminHome },
      { path: 'dashboard', component: AdminHome }
    ]
  },
  { path: '**', redirectTo: '' }
];