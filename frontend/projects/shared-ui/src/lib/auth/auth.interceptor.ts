import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { LIMS_PORTAL_CONFIG } from '../api/portal-config';
import { AuthService } from './auth.service';

/** Auth endpoints that must never trigger a refresh-and-retry. */
const NO_REFRESH = [
  'auth/login',
  'auth/staff/login',
  'auth/refresh',
  'auth/logout',
  'auth/register',
  'auth/forgot-password',
  'auth/resend-verification',
  'auth/verify-email',
];

/**
 * For calls to our API: adds the Bearer token and the Dev Tunnels header,
 * and on 401 refreshes once and retries (docs/sharedContract.md §1.1, §3.1).
 */
export const limsAuthInterceptor: HttpInterceptorFn = (req, next) => {
  const config = inject(LIMS_PORTAL_CONFIG);
  const auth = inject(AuthService);

  const apiPrefix = `${config.apiBaseUrl.replace(/\/+$/, '')}/api/`;
  if (!req.url.startsWith(apiPrefix)) {
    return next(req);
  }

  const send = (request: HttpRequest<unknown>) => {
    const token = auth.accessToken();
    return next(
      request.clone({
        setHeaders: {
          'X-Tunnel-Skip-AntiPhishing-Page': 'true',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      }),
    );
  };

  const canRefresh = !NO_REFRESH.some((path) => req.url.includes(`/api/v1/${path}`));

  return send(req).pipe(
    catchError((error: unknown) => {
      if (!canRefresh || !(error instanceof HttpErrorResponse) || error.status !== 401) {
        return throwError(() => error);
      }
      return from(auth.refresh()).pipe(
        switchMap((renewed) => {
          if (renewed) {
            return send(req);
          }
          void auth.sessionExpired();
          return throwError(() => error);
        }),
      );
    }),
  );
};
