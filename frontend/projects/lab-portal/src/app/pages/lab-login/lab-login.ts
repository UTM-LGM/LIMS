import { Component } from '@angular/core';
import { StaffLogin } from 'shared-ui';

/** Lab-portal sign-in: Operator, Supervisor and Signatory roles (docs/sharedContract.md §3.3). */
@Component({
  selector: 'app-lab-login',
  imports: [StaffLogin],
  template: `
    <lims-staff-login
      badge="LABORATORY / BKPT PORTAL"
      subtitle="Authorised laboratory operators, supervisors and signatories only"
      buttonLabel="Sign in to Laboratory Portal" />
  `,
})
export class LabLogin {}
