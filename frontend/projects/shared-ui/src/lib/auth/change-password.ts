import { Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiProblem, fieldError, problemMessage } from '../api/problem';
import { passwordPolicyError } from '../api/portal-config';
import { AuthService } from './auth.service';

/**
 * Change-password screen for all portals (docs/sharedContract.md §3.4).
 * Shown automatically when the user signed in with a system-issued password.
 */
@Component({
  selector: 'lims-change-password',
  imports: [FormsModule],
  styleUrl: './auth-card.css',
  template: `
    <div class="lims-auth-bg" [class.light]="light()">
      <div class="lims-auth-card">
        <div class="lims-badge">ACCOUNT SECURITY</div>
        <h1>Change your password</h1>
        @if (auth.mustChangePassword()) {
          <p class="subtitle">You signed in with a temporary password. Choose a new password to continue.</p>
        } @else {
          <p class="subtitle">Signed in as <strong>{{ auth.displayUserId() }}</strong>.</p>
        }

        <form (ngSubmit)="submit()">
          <div class="form-group">
            <label for="currentPassword">Current password</label>
            <input id="currentPassword" type="password" name="currentPassword" autocomplete="current-password"
              [(ngModel)]="currentPassword" />
            @if (field('currentPassword'); as msg) { <div class="field-error">{{ msg }}</div> }
          </div>

          <div class="form-group">
            <label for="newPassword">New password</label>
            <input id="newPassword" type="password" name="newPassword" autocomplete="new-password"
              [(ngModel)]="newPassword" />
            <div class="hint">At least 8 characters, with an upper-case letter, a lower-case letter and a digit.</div>
            @if (field('newPassword'); as msg) { <div class="field-error">{{ msg }}</div> }
          </div>

          <div class="form-group">
            <label for="confirmPassword">Confirm new password</label>
            <input id="confirmPassword" type="password" name="confirmPassword" autocomplete="new-password"
              [(ngModel)]="confirmPassword" />
          </div>

          @if (error()) { <div class="alert error">{{ error() }}</div> }

          <button type="submit" class="btn-primary" [disabled]="busy()">
            {{ busy() ? 'Saving…' : 'Change password' }}
          </button>
        </form>

        <button type="button" class="btn-link" (click)="auth.logout()">Sign out</button>
      </div>
    </div>
  `,
})
export class ChangePassword {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Use inside a portal page (no dark full-screen background). */
  readonly light = input(false);

  currentPassword = '';
  newPassword = '';
  confirmPassword = '';

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  private readonly problem = signal<ApiProblem | null>(null);

  protected field(name: string): string | undefined {
    return fieldError(this.problem(), name);
  }

  async submit(): Promise<void> {
    this.problem.set(null);
    if (!this.currentPassword || !this.newPassword || !this.confirmPassword) {
      this.error.set('Please fill in all three fields.');
      return;
    }
    const policy = passwordPolicyError(this.newPassword);
    if (policy) {
      this.error.set(policy);
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.error.set('The new passwords do not match.');
      return;
    }

    this.error.set('');
    this.busy.set(true);
    try {
      await this.auth.changePassword(this.currentPassword, this.newPassword);
      await this.router.navigate([this.auth.config.homePath], { queryParams: { passwordChanged: true } });
    } catch (e) {
      const problem = e as ApiProblem;
      this.problem.set(problem);
      const shownByField = this.field('currentPassword') || this.field('newPassword');
      this.error.set(shownByField ? '' : problemMessage(problem));
    } finally {
      this.busy.set(false);
    }
  }
}
