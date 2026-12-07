import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiProblem, AuthService, problemMessage } from 'shared-ui';

declare const grecaptcha: {
  render(container: HTMLElement, options: Record<string, unknown>): number;
  reset(widgetId?: number): void;
};

/** Customer sign-in (POST /auth/login, docs/sharedContract.md §5). */
@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.css'
})
export class Login implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('recaptchaContainer') recaptchaContainer!: ElementRef<HTMLElement>;

  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  // reCAPTCHA v2 site key (Google's public test key in development; production key from LGM).
  private readonly siteKey = '6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI';
  private widgetId: number | null = null;
  private renderTimer: ReturnType<typeof setTimeout> | undefined;

  showPassword = false;
  formData = {
    email: '',
    password: '',
    rememberMe: false
  };

  protected readonly captchaToken = signal('');
  protected readonly busy = signal(false);
  protected readonly formError = signal('');
  protected readonly notice = signal('');
  protected readonly showResend = signal(false);
  protected readonly resendSent = signal(false);

  ngOnInit() {
    const params = this.route.snapshot.queryParamMap;
    if (params.get('emailVerified') === 'true') {
      this.notice.set('Email verified. You can now sign in.');
    } else if (params.get('emailVerified') === 'false') {
      this.formError.set('This verification link is invalid or has expired. Enter your email below and request a new one.');
      this.showResend.set(true);
    } else if (params.has('sessionExpired')) {
      this.notice.set('Your session has ended. Please sign in again.');
    } else if (params.has('noAccess')) {
      this.formError.set('This account cannot use the customer portal.');
    }
  }

  ngAfterViewInit() {
    this.renderRecaptcha();
  }

  ngOnDestroy() {
    clearTimeout(this.renderTimer);
  }

  private renderRecaptcha() {
    if (typeof grecaptcha !== 'undefined' && typeof grecaptcha.render === 'function' && this.recaptchaContainer) {
      this.widgetId = grecaptcha.render(this.recaptchaContainer.nativeElement, {
        sitekey: this.siteKey,
        callback: (token: string) => {
          this.captchaToken.set(token);
          this.formError.set('');
        },
        'expired-callback': () => this.captchaToken.set('')
      });
    } else {
      // Retry while the Google script is still loading.
      this.renderTimer = setTimeout(() => this.renderRecaptcha(), 300);
    }
  }

  private resetRecaptcha() {
    this.captchaToken.set('');
    if (this.widgetId !== null && typeof grecaptcha !== 'undefined') {
      grecaptcha.reset(this.widgetId);
    }
  }

  togglePassword() {
    this.showPassword = !this.showPassword;
  }

  async onSubmit() {
    const email = this.formData.email.trim();
    if (!email || !this.formData.password) {
      this.formError.set('Please enter both your email address and password.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.formError.set('Please enter a valid email address.');
      return;
    }
    if (!this.captchaToken()) {
      this.formError.set('Please complete the reCAPTCHA verification.');
      return;
    }

    this.formError.set('');
    this.notice.set('');
    this.showResend.set(false);
    this.busy.set(true);
    try {
      const response = await this.auth.login({
        email,
        password: this.formData.password,
        recaptchaToken: this.captchaToken(),
        rememberMe: this.formData.rememberMe
      });
      if (response.mustChangePassword) {
        await this.router.navigate(['/change-password']);
        return;
      }
      const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
      await this.router.navigateByUrl(returnUrl?.startsWith('/portal') ? returnUrl : '/portal/inquiry');
    } catch (e) {
      this.handleError(e as ApiProblem);
    } finally {
      this.busy.set(false);
    }
  }

  async resendVerification() {
    const email = this.formData.email.trim();
    if (!email) {
      this.formError.set('Enter your email address first.');
      return;
    }
    try {
      await this.auth.resendVerification(email);
      this.resendSent.set(true);
      this.formError.set('');
      this.notice.set('If the account needs verifying, a new link has been sent. Check your inbox.');
    } catch (e) {
      this.formError.set(problemMessage(e as ApiProblem));
    }
  }

  private handleError(problem: ApiProblem) {
    this.formData.password = '';
    this.resetRecaptcha();
    switch (problem.code) {
      case 'invalid_credentials':
        this.formError.set('Incorrect email or password.');
        break;
      case 'captcha_failed':
        this.formError.set('CAPTCHA verification failed. Please try again.');
        break;
      case 'email_not_verified':
        this.formError.set('Please verify your email address before signing in.');
        this.showResend.set(true);
        this.resendSent.set(false);
        break;
      case 'account_locked':
        this.formError.set(problem.detail ?? 'Too many failed attempts. Your account is locked for 15 minutes.');
        break;
      default:
        this.formError.set(problemMessage(problem, 'Sign-in failed. Please try again.'));
    }
  }
}
