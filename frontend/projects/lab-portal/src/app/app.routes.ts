import { Routes } from '@angular/router';
import { LabLayout } from './layout/lab-layout/lab-layout';
import { LabLogin } from './pages/lab-login/lab-login';
import { LabHome } from './pages/lab-home/lab-home';
import { LabServiceRequest } from './pages/lab-service-request/lab-service-request';
import { LabTesting } from './pages/lab-testing/lab-testing';
import { LabReportCertificate } from './pages/lab-report-certificate/lab-report-certificate';
import { LabStatus } from './pages/lab-status/lab-status';
import { LabDashboard } from './pages/lab-dashboard/lab-dashboard';

export const routes: Routes = [
  { path: 'login', component: LabLogin },
  {
    path: '',
    component: LabLayout,
    children: [
      { path: '', component: LabHome },
      { path: 'service-request', component: LabServiceRequest },
      { path: 'testing', component: LabTesting },             // placeholder 7.3
      { path: 'report-certificate', component: LabReportCertificate },  // placeholder 7.4
      { path: 'status', component: LabStatus },              // placeholder 7.5
      { path: 'dashboard', component: LabDashboard }            // placeholder 7.6
    ]
  },
  { path: '**', redirectTo: '' }
];