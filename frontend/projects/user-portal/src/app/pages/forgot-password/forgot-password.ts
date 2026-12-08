import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiProblem, AuthService, problemMessage } from 'shared-ui';

/** Forgot password (POST /auth/forgot-password, URS 4.1.2): the API emails a temporary password. */
@Component({
  selector: 'app-forgot-password',
  imports: [FormsModule, RouterLink],
  templateUrl: './forgot-password.html',
  styleUrl: './forgot-password.css'
})
export class ForgotPassword {
  private readonly auth = inject(AuthService);

  email = '';
  protected readonly formError = signal('');
  protected readonly isSubmitted = signal(false);
  protected readonly busy = signal(false);

  async onSubmit() {
    const email = this.email.trim();
    if (!email) {
      this.formError.set('Please enter your registered email address.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.formError.set('Please enter a valid email address.');
      return;
    }

    this.formError.set('');
    this.busy.set(true);
    try {
      // Always 202, whether or not the email is registered.
      await this.auth.forgotPassword(email);
      this.isSubmitted.set(true);
    } catch (e) {
      this.formError.set(problemMessage(e as ApiProblem));
    } finally {
      this.busy.set(false);
    }
  }

  resetForm() {
    this.isSubmitted.set(false);
    this.email = '';
    this.formError.set('');
  }
}
