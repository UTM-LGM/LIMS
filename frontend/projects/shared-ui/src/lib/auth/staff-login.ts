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

        @if (mode() === 'forgot') {
          <form (ngSubmit)="requestTemporaryPassword()">
            <p class="hint form-intro">
              Enter your LGM email. If it is registered, we will email you a temporary password, valid for 30 minutes.
              Your current password keeps working until you use it.
            </p>
            <div class="form-group">
              <label for="forgotEmail">LGM email</label>
              <input id="forgotEmail" type="text" name="forgotEmail" autocomplete="username"
                placeholder="name@lgm.gov.my" [(ngModel)]="forgotEmail" />
            </div>

            @if (error()) { <div class="alert error">{{ error() }}</div> }

            <button type="submit" class="btn-primary" [disabled]="busy()">
              {{ busy() ? 'Sending…' : 'Send temporary password' }}
            </button>
          </form>
          <button type="button" class="btn-link" (click)="showLogin()">← Back to sign in</button>
        } @else {
        <form (ngSubmit)="submit()">
          <div class="form-group">
            <label for="login">Staff ID or LGM email</label>
            <input id="login" type="text" name="login" autocomplete="username"
              placeholder="e.g. S12345 or name@lgm.gov.my" [(ngModel)]="login" />
          </div>

          <div class="form-group">
            <label for="password">Password</label>
            <div class="password-wrapper">
              <input id="password" [type]="showPassword() ? 'text' : 'password'" name="password"
                autocomplete="current-password" placeholder="Enter staff password" [(ngModel)]="password" />
              <button type="button" class="btn-toggle-pw" (click)="showPassword.set(!showPassword())"
                [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'">
                {{ showPassword() ? 'Hide' : 'Show' }}
              </button>
            </div>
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
        <button type="button" class="btn-link" (click)="showForgot()">Forgot password?</button>
        }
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
  protected readonly showPassword = signal(false);
  protected readonly mode = signal<'login' | 'forgot'>('login');
  forgotEmail = '';

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    if (params.has('sessionExpired')) {
      this.notice.set('Your session has ended. Please sign in again.');
    } else if (params.has('noAccess')) {
      this.notice.set('Your account does not have access to this portal.');
    }
  }

  showForgot(): void {
    // Pre-fill when the user already typed an email (staff IDs can't be used here).
    this.forgotEmail = this.login.includes('@') ? this.login.trim() : '';
    this.error.set('');
    this.notice.set('');
    this.mode.set('forgot');
  }

  showLogin(): void {
    this.error.set('');
    this.mode.set('login');
  }

  /** POST /auth/forgot-password: always 202, so the message never reveals whether the email exists. */
  async requestTemporaryPassword(): Promise<void> {
    const email = this.forgotEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.error.set('Please enter your LGM email address (the staff ID cannot be used here).');
      return;
    }
    this.error.set('');
    this.busy.set(true);
    try {
      await this.auth.forgotPassword(email);
      this.login = email;
      this.password = '';
      this.mode.set('login');
      this.notice.set(
        'If the email is registered, a temporary password has been sent. It is valid for 30 minutes; sign in with it to choose a new password.',
      );
    } catch (e) {
      this.error.set(problemMessage(e as ApiProblem));
    } finally {
      this.busy.set(false);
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
