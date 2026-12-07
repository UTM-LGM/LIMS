import { Component } from '@angular/core';
import { ChangePassword } from 'shared-ui';

@Component({
  selector: 'app-change-password-page',
  imports: [ChangePassword],
  template: `<lims-change-password [light]="true" />`,
})
export class ChangePasswordPage {}
