import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthResponse, MeResponse } from '../api/models';
import { ApiProblem } from '../api/problem';
import { limsAuthInterceptor } from './auth.interceptor';
import { authGuard, guestGuard } from './auth.guards';
import { AuthService } from './auth.service';
import { provideLimsTestConfig } from './provide-lims-auth';

const API = 'http://api.test/api/v1';

/** Lets pending promise chains (refresh, then retry) run. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function user(overrides: Partial<MeResponse> = {}): MeResponse {
  return {
    id: 'u1',
    userName: 'aisyah@example.com',
    email: 'aisyah@example.com',
    firstName: 'Aisyah',
    lastName: 'Rahman',
    userType: 'Customer',
    roles: ['Customer'],
    units: [],
    mustChangePassword: false,
    isOverseas: false,
    profile: null,
    ...overrides,
  };
}

function authResponse(n: number, overrides: Partial<AuthResponse> = {}, me: Partial<MeResponse> = {}): AuthResponse {
  const inMinutes = (m: number) => new Date(Date.now() + m * 60_000).toISOString();
  return {
    accessToken: `access-${n}`,
    accessTokenExpiresAt: inMinutes(15),
    refreshToken: `refresh-${n}`,
    refreshTokenExpiresAt: inMinutes(60 * 24),
    mustChangePassword: false,
    user: user(me),
    ...overrides,
  };
}

describe('AuthService + interceptor', () => {
  let auth: AuthService;
  let http: HttpTestingController;
  let client: HttpClient;

  function setup(config: Parameters<typeof provideLimsTestConfig>[0] = {}) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([limsAuthInterceptor])),
        provideHttpClientTesting(),
        provideLimsTestConfig(config),
      ],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
  }

  async function signIn(rememberMe = false, response = authResponse(1)) {
    const done = auth.login({ email: 'aisyah@example.com', password: 'Rubber2026x', recaptchaToken: 't', rememberMe });
    http.expectOne(`${API}/auth/login`).flush(response);
    await done;
  }

  beforeEach(() => {
    TestBed.resetTestingModule();
    sessionStorage.clear();
    localStorage.clear();
  });

  afterEach(() => http.verify());

  it('signs in and exposes the user ID', async () => {
    setup();
    await signIn();
    expect(auth.isSignedIn()).toBe(true);
    expect(auth.displayUserId()).toBe('aisyah@example.com');
    expect(auth.hasPortalAccess()).toBe(true);
  });

  it('keeps the refresh token in sessionStorage, or localStorage with remember me', async () => {
    setup();
    await signIn(false);
    expect(sessionStorage.getItem('lims-test.refreshToken')).toContain('refresh-1');
    expect(localStorage.getItem('lims-test.refreshToken')).toBeNull();

    await signIn(true, authResponse(2));
    expect(localStorage.getItem('lims-test.refreshToken')).toContain('refresh-2');
    expect(sessionStorage.getItem('lims-test.refreshToken')).toBeNull();
  });

  it('turns API errors into problems with a code', async () => {
    setup();
    const done = auth.login({ email: 'a@b.co', password: 'x', recaptchaToken: 't', rememberMe: false });
    http
      .expectOne(`${API}/auth/login`)
      .flush({ status: 401, code: 'invalid_credentials', detail: 'Incorrect email or password.' }, { status: 401, statusText: 'Unauthorized' });
    await expect(done).rejects.toMatchObject({ status: 401, code: 'invalid_credentials' } satisfies Partial<ApiProblem>);
    expect(auth.isSignedIn()).toBe(false);
  });

  it('adds the bearer token and tunnel header to API calls only', async () => {
    setup();
    await signIn();

    void firstValueFrom(client.get(`${API}/units`));
    const apiCall = http.expectOne(`${API}/units`);
    expect(apiCall.request.headers.get('Authorization')).toBe('Bearer access-1');
    expect(apiCall.request.headers.get('X-Tunnel-Skip-AntiPhishing-Page')).toBe('true');
    apiCall.flush([]);

    void firstValueFrom(client.get('https://elsewhere.test/data'));
    const other = http.expectOne('https://elsewhere.test/data');
    expect(other.request.headers.has('Authorization')).toBe(false);
    other.flush({});
  });

  it('refreshes once on 401, stores the rotated tokens and retries', async () => {
    setup();
    await signIn();

    const result = firstValueFrom(client.get<string[]>(`${API}/units`));
    http.expectOne(`${API}/units`).flush(null, { status: 401, statusText: 'Unauthorized' });

    const refresh = http.expectOne(`${API}/auth/refresh`);
    expect(refresh.request.body).toEqual({ refreshToken: 'refresh-1' });
    refresh.flush(authResponse(2));
    await settle();

    const retry = http.expectOne(`${API}/units`);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer access-2');
    retry.flush(['G-TACR']);

    expect(await result).toEqual(['G-TACR']);
    expect(sessionStorage.getItem('lims-test.refreshToken')).toContain('refresh-2');
  });

  it('runs only one refresh when several calls get 401 together', async () => {
    setup();
    await signIn();

    const a = firstValueFrom(client.get(`${API}/a`));
    const b = firstValueFrom(client.get(`${API}/b`));
    http.expectOne(`${API}/a`).flush(null, { status: 401, statusText: 'Unauthorized' });
    http.expectOne(`${API}/b`).flush(null, { status: 401, statusText: 'Unauthorized' });

    http.expectOne(`${API}/auth/refresh`).flush(authResponse(2));
    await settle();

    http.expectOne(`${API}/a`).flush('A');
    http.expectOne(`${API}/b`).flush('B');
    expect(await Promise.all([a, b])).toEqual(['A', 'B']);
  });

  it('signs out when the refresh token is rejected', async () => {
    setup();
    await signIn();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const result = firstValueFrom(client.get(`${API}/units`));
    http.expectOne(`${API}/units`).flush(null, { status: 401, statusText: 'Unauthorized' });
    http
      .expectOne(`${API}/auth/refresh`)
      .flush({ status: 401, code: 'invalid_refresh_token' }, { status: 401, statusText: 'Unauthorized' });

    await expect(result).rejects.toBeTruthy();
    expect(auth.isSignedIn()).toBe(false);
    expect(sessionStorage.getItem('lims-test.refreshToken')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { sessionExpired: true } });
  });

  it('refuses a staff user whose roles do not fit the portal', async () => {
    setup({ userType: 'Staff', allowedRoles: ['Operator', 'Supervisor', 'Signatory'] });
    const done = auth.staffLogin({ login: 'S1', password: 'x', rememberMe: false });
    http.expectOne(`${API}/auth/staff/login`).flush(authResponse(1, {}, { userType: 'Staff', roles: ['Admin'] }));
    await settle();
    http.expectOne(`${API}/auth/logout`).flush(null, { status: 204, statusText: 'No Content' });

    await expect(done).rejects.toMatchObject({ code: 'no_portal_access' });
    expect(auth.isSignedIn()).toBe(false);
  });

  it('restores the session from a stored refresh token at start-up', async () => {
    sessionStorage.setItem(
      'lims-test.refreshToken',
      JSON.stringify({ token: 'refresh-9', expiresAt: new Date(Date.now() + 3_600_000).toISOString() }),
    );
    setup();
    const restored = auth.restoreSession();
    http.expectOne(`${API}/auth/refresh`).flush(authResponse(10));
    await restored;
    expect(auth.isSignedIn()).toBe(true);
  });

  it('logout revokes the refresh token and clears storage', async () => {
    setup();
    await signIn();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const done = auth.logout();
    const call = http.expectOne(`${API}/auth/logout`);
    expect(call.request.body).toEqual({ refreshToken: 'refresh-1' });
    call.flush(null, { status: 204, statusText: 'No Content' });
    await done;

    expect(auth.isSignedIn()).toBe(false);
    expect(sessionStorage.getItem('lims-test.accessToken')).toBeNull();
  });

  describe('guards', () => {
    const runGuard = (guard: typeof authGuard, url = '/portal/inquiry') =>
      TestBed.runInInjectionContext(() => guard({} as never, { url } as never)) as boolean | UrlTree;

    it('sends signed-out users to login with the requested URL', () => {
      setup();
      const result = runGuard(authGuard) as UrlTree;
      expect(result.toString()).toBe('/login?returnUrl=%2Fportal%2Finquiry');
    });

    it('sends users with a pending password change to change password', async () => {
      setup();
      await signIn(false, authResponse(1, { mustChangePassword: true }));
      expect((runGuard(authGuard) as UrlTree).toString()).toBe('/change-password');
    });

    it('lets a signed-in user through and keeps them off the login page', async () => {
      setup({ homePath: '/portal/inquiry' });
      await signIn();
      expect(runGuard(authGuard)).toBe(true);
      expect((runGuard(guestGuard) as UrlTree).toString()).toBe('/portal/inquiry');
    });
  });
});
