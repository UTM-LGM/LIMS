import { Routes } from '@angular/router';
import { PublicLayout } from './layout/public-layout/public-layout';
import { CustomerLayout } from './layout/customer-layout/customer-layout';
import { Home } from './pages/home/home';
import { About } from './pages/about/about';
import { Products } from './pages/products/products';
import { Contact } from './pages/contact/contact';
import { Register } from './pages/register/register';
import { Login } from './pages/login/login';
import { ForgotPassword } from './pages/forgot-password/forgot-password';
import { Inquiry } from './pages/portal/inquiry/inquiry';
import { Registration } from './pages/portal/registration/registration';
import { Payment } from './pages/portal/payment/payment';
import { Status } from './pages/portal/status/status';
import { Dashboard } from './pages/portal/dashboard/dashboard';

export const routes: Routes = [
  {
    path: '',
    component: PublicLayout,
    children: [
      { path: '', component: Home },
      { path: 'about', component: About },
      { path: 'products', component: Products },
      { path: 'contact', component: Contact },
      { path: 'register', component: Register },
      { path: 'login', component: Login },
      { path: 'forgot-password', component: ForgotPassword }
    ]
  },
  {
    path: 'portal',
    component: CustomerLayout,
    children: [
      { path: '', redirectTo: 'inquiry', pathMatch: 'full' },
      { path: 'inquiry', component: Inquiry },
      { path: 'registration', component: Registration }, // placeholder sementara
      { path: 'payment', component: Payment },      // placeholder sementara
      { path: 'status', component: Status },       // placeholder sementara
      { path: 'dashboard', component: Dashboard }     // placeholder sementara
    ]
  },
  { path: '**', redirectTo: '' }
];