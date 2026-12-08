import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { EnvironmentProviders, Provider, inject, makeEnvironmentProviders, provideAppInitializer } from '@angular/core';
import { LIMS_PORTAL_CONFIG, LimsPortalConfig } from '../api/portal-config';
import { limsAuthInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

/** Everything a portal needs to talk to the LIMS API: HttpClient, the auth interceptor and session restore at start-up. */
export function provideLimsAuth(config: LimsPortalConfig): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: LIMS_PORTAL_CONFIG, useValue: config },
    provideHttpClient(withFetch(), withInterceptors([limsAuthInterceptor])),
    provideAppInitializer(() => inject(AuthService).restoreSession()),
  ]);
}

/** Config only, for unit tests (pair with provideHttpClient() + provideHttpClientTesting()). */
export function provideLimsTestConfig(overrides: Partial<LimsPortalConfig> = {}): Provider {
  return {
    provide: LIMS_PORTAL_CONFIG,
    useValue: {
      apiBaseUrl: 'http://api.test',
      userType: 'Customer',
      allowedRoles: ['Customer'],
      loginPath: '/login',
      homePath: '/',
      changePasswordPath: '/change-password',
      storagePrefix: 'lims-test',
      ...overrides,
    } satisfies LimsPortalConfig,
  };
}
