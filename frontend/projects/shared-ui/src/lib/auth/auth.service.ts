import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, firstValueFrom, timeout } from 'rxjs';
import {
  AuthResponse,
  CustomerLoginRequest,
  MeResponse,
  MyLesenRecord,
  RegisterRequest,
  RegisterResponse,
  StaffLoginRequest,
} from '../api/models';
import { ApiProblem, toApiProblem } from '../api/problem';
import { LIMS_PORTAL_CONFIG } from '../api/portal-config';
import { TokenStore } from './token-store';

/**
 * Session state and every /api/v1/auth call (docs/sharedContract.md §3 and §5).
 * Methods throw an {@link ApiProblem} on failure.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly store = inject(TokenStore);
  readonly config = inject(LIMS_PORTAL_CONFIG);

  private readonly currentUser = signal<MeResponse | null>(null);
  private refreshInFlight: Promise<boolean> | null = null;

  /** Signed-in user, or null. */
  readonly user = this.currentUser.asReadonly();
  readonly isSignedIn = computed(() => this.currentUser() !== null);
  readonly mustChangePassword = computed(() => this.currentUser()?.mustChangePassword ?? false);
  /** User ID for the portal header (URS 5.1 "Displays the logged-in user ID"). */
  readonly displayUserId = computed(() => this.currentUser()?.userName ?? '');
  readonly hasPortalAccess = computed(() => {
    const user = this.currentUser();
    return (
      user !== null &&
      user.userType === this.config.userType &&
      this.config.allowedRoles.some((role) => user.roles.includes(role))
    );
  });

  apiUrl(path: string): string {
    return `${this.config.apiBaseUrl.replace(/\/+$/, '')}/api/v1/${path.replace(/^\/+/, '')}`;
  }

  /** Access token for the interceptor (may be expired; a 401 triggers a refresh). */
  accessToken(): string | null {
    return this.store.rawAccessToken();
  }

  // ── Sign-in ────────────────────────────────────────────────────────────

  async login(request: CustomerLoginRequest): Promise<AuthResponse> {
    const response = await this.call(this.http.post<AuthResponse>(this.apiUrl('auth/login'), request));
    this.startSession(response, request.rememberMe);
    return response;
  }

  /** Staff login. Rejects with code `no_portal_access` when the user's roles don't fit this portal. */
  async staffLogin(request: StaffLoginRequest): Promise<AuthResponse> {
    const response = await this.call(this.http.post<AuthResponse>(this.apiUrl('auth/staff/login'), request));
    this.startSession(response, request.rememberMe);
    if (!this.hasPortalAccess()) {
      await this.logout(false);
      throw {
        status: 403,
        code: 'no_portal_access',
        detail: 'Your account does not have access to this portal.',
      } satisfies ApiProblem;
    }
    return response;
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<AuthResponse> {
    const response = await this.call(
      this.http.post<AuthResponse>(this.apiUrl('auth/change-password'), { currentPassword, newPassword }),
    );
    // A new token pair; all other sessions of this user are now signed out.
    this.startSession(response);
    return response;
  }

  /** Revokes the refresh token, clears the session and (by default) goes to the login page. */
  async logout(navigate = true): Promise<void> {
    const refreshToken = this.store.refreshToken();
    this.endSession();
    if (refreshToken) {
      try {
        await this.call(this.http.post<void>(this.apiUrl('auth/logout'), { refreshToken }));
      } catch {
        // Logout always succeeds locally.
      }
    }
    if (navigate) {
      await this.router.navigate([this.config.loginPath]);
    }
  }

  // ── Anonymous endpoints ───────────────────────────────────────────────

  register(request: RegisterRequest): Promise<RegisterResponse> {
    return this.call(this.http.post<RegisterResponse>(this.apiUrl('auth/register'), request));
  }

  resendVerification(email: string): Promise<void> {
    return this.call(this.http.post<void>(this.apiUrl('auth/resend-verification'), { email }));
  }

  forgotPassword(email: string): Promise<void> {
    return this.call(this.http.post<void>(this.apiUrl('auth/forgot-password'), { email }));
  }

  /**
   * Company details for a MyLesen licence number such as U/06/12750.
   * The slashes are sent as path separators: the encoded form (%2F) is answered with a redirect
   * that carries no CORS headers, so a browser would block it.
   */
  lookupMyLesen(licenceNo: string): Promise<MyLesenRecord> {
    const path = licenceNo.trim().split('/').map(encodeURIComponent).join('/');
    return this.call(this.http.get<MyLesenRecord>(this.apiUrl(`mylesen/${path}`)));
  }

  // ── Session upkeep ────────────────────────────────────────────────────

  /**
   * Swaps the refresh token for a new pair. Only one refresh runs at a time,
   * because re-using a refresh token signs the user out everywhere (§3.1).
   * Resolves false when the session can't be renewed.
   */
  refresh(): Promise<boolean> {
    this.refreshInFlight ??= this.doRefresh().finally(() => (this.refreshInFlight = null));
    return this.refreshInFlight;
  }

  /** Session expired for good: clear it and send the user to sign in again. */
  async sessionExpired(): Promise<void> {
    this.endSession();
    await this.router.navigate([this.config.loginPath], { queryParams: { sessionExpired: true } });
  }

  /** Runs at app start: rebuilds the session from stored tokens. Never throws. */
  async restoreSession(): Promise<void> {
    try {
      if (this.store.accessToken()) {
        this.currentUser.set(await this.call(this.http.get<MeResponse>(this.apiUrl('auth/me')), 10_000));
      } else if (this.store.refreshToken()) {
        await this.refresh();
      }
    } catch {
      // API unreachable or session invalid: start signed out but keep tokens for a later retry.
      this.currentUser.set(null);
    }
  }

  private async doRefresh(): Promise<boolean> {
    const refreshToken = this.store.refreshToken();
    if (!refreshToken) {
      return false;
    }
    try {
      const response = await this.call(
        this.http.post<AuthResponse>(this.apiUrl('auth/refresh'), { refreshToken }),
        10_000,
      );
      this.startSession(response);
      return true;
    } catch (error) {
      if ((error as ApiProblem).status === 401) {
        this.endSession();
      }
      return false;
    }
  }

  private startSession(response: AuthResponse, rememberMe?: boolean): void {
    this.store.save(response, rememberMe);
    this.currentUser.set({ ...response.user, mustChangePassword: response.mustChangePassword });
  }

  private endSession(): void {
    this.store.clear();
    this.currentUser.set(null);
  }

  private async call<T>(request: Observable<T>, timeoutMs = 30_000): Promise<T> {
    try {
      return await firstValueFrom(request.pipe(timeout(timeoutMs)));
    } catch (error) {
      throw toApiProblem(error);
    }
  }
}
