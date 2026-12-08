import { Component } from '@angular/core';
import { StaffLogin } from 'shared-ui';

/** Admin-portal sign-in: Admin and System Manager roles (docs/sharedContract.md §3.3). */
@Component({
  selector: 'app-admin-login',
  imports: [StaffLogin],
  template: `
    <lims-staff-login
      badge="STAFF & ADMINISTRATOR PORTAL"
      subtitle="Authorised UKA / unit administrators and System Managers only"
      buttonLabel="Sign in to Admin Console" />
  `,
})
export class AdminLogin {}
