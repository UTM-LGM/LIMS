import { Routes } from '@angular/router';
import { ChangePassword, authGuard, guestGuard, signedInGuard } from 'shared-ui';
import { LabLayout } from './layout/lab-layout/lab-layout';
import { LabLogin } from './pages/lab-login/lab-login';
import { LabHome } from './pages/lab-home/lab-home';
import { LabServiceRequest } from './pages/lab-service-request/lab-service-request';
import { LabTesting } from './pages/lab-testing/lab-testing';
import { LabReportCertificate } from './pages/lab-report-certificate/lab-report-certificate';
import { LabStatus } from './pages/lab-status/lab-status';
import { LabDashboard } from './pages/lab-dashboard/lab-dashboard';

export const routes: Routes = [
  { path: 'login', component: LabLogin, canActivate: [guestGuard] },
  { path: 'change-password', component: ChangePassword, canActivate: [signedInGuard] },
  {
    path: '',
    component: LabLayout,
    canActivate: [authGuard],
    children: [
      { path: '', component: LabHome },
      { path: 'service-request', component: LabServiceRequest },
      { path: 'testing', component: LabTesting },
      { path: 'report-certificate', component: LabReportCertificate },
      { path: 'status', component: LabStatus },
      { path: 'dashboard', component: LabDashboard }
    ]
  },
  { path: '**', redirectTo: '' }
];