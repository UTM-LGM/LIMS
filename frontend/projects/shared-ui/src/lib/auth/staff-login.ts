import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiProblem, problemMessage } from '../api/problem';
import { AuthService } from './auth.service';

/**
 * Staff sign-in for admin-portal and lab-portal (POST /auth/staff/login, docs/sharedContract.md §5).
 * Accepts the LGM email or the staff ID. Users whose roles don't fit the portal are refused.
 */
@Component({
  selector: 'lims-staff-login',
  imports: [FormsModule],
  styleUrl: './auth-card.css',
  template: `
    <div class="lims-auth-bg">
      <div class="lims-auth-card">
        <div class="lims-badge">{{ badge() }}</div>
        <h1>MRB Technical Services System</h1>
        <p class="subtitle">{{ subtitle() }}</p>

        @if (notice()) { <div class="alert info">{{ notice() }}</div> }

        <form (ngSubmit)="submit()">
          <div class="form-group">
            <label for="login">Staff ID or LGM email</label>
            <input id="login" type="text" name="login" autocomplete="username"
              placeholder="e.g. S12345 or name@lgm.gov.my" [(ngModel)]="login" />
          </div>

          <div class="form-group">
            <label for="password">Password</label>
            <input id="password" type="password" name="password" autocomplete="current-password"
              placeholder="Enter staff password" [(ngModel)]="password" />
          </div>

          <label class="checkbox-row">
            <input type="checkbox" name="rememberMe" [(ngModel)]="rememberMe" />
            Keep me signed in on this computer
          </label>

          @if (error()) { <div class="alert error">{{ error() }}</div> }

          <button type="submit" class="btn-primary" [disabled]="busy()">
            {{ busy() ? 'Signing in…' : buttonLabel() }}
          </button>
        </form>
      </div>
    </div>
  `,
})
export class StaffLogin implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly badge = input('STAFF PORTAL');
  readonly subtitle = input('Authorised LGM staff only');
  readonly buttonLabel = input('Sign in');

  login = '';
  password = '';
  rememberMe = false;

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    if (params.has('sessionExpired')) {
      this.notice.set('Your session has ended. Please sign in again.');
    } else if (params.has('noAccess')) {
      this.notice.set('Your account does not have access to this portal.');
    }
  }

  async submit(): Promise<void> {
    if (!this.login.trim() || !this.password) {
      this.error.set('Please enter your staff ID or LGM email and your password.');
      return;
    }
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    try {
      const response = await this.auth.staffLogin({
        login: this.login.trim(),
        password: this.password,
        rememberMe: this.rememberMe,
      });
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      if (response.mustChangePassword) {
        await this.router.navigate([this.auth.config.changePasswordPath]);
      } else {
        await this.router.navigateByUrl(returnUrl?.startsWith('/') ? returnUrl : this.auth.config.homePath);
      }
    } catch (e) {
      this.error.set(staffLoginMessage(e as ApiProblem));
      this.password = '';
    } finally {
      this.busy.set(false);
    }
  }
}

function staffLoginMessage(problem: ApiProblem): string {
  switch (problem.code) {
    case 'invalid_credentials':
      return 'Incorrect staff ID / email or password.';
    case 'account_locked':
      return problem.detail ?? 'Too many failed attempts. The account is locked for 15 minutes.';
    case 'no_portal_access':
      return problem.detail ?? 'Your account does not have access to this portal.';
    default:
      return problemMessage(problem, 'Sign-in failed. Please try again.');
  }
}
