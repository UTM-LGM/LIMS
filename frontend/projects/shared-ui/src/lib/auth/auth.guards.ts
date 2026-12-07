import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/**
 * Protects a portal's pages: signed in, password change done, and a role that fits the portal.
 * Otherwise redirects to login (keeping the requested URL) or to change password.
 */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const { loginPath, changePasswordPath } = auth.config;

  if (!auth.isSignedIn()) {
    return router.createUrlTree([loginPath], { queryParams: { returnUrl: state.url } });
  }
  if (auth.mustChangePassword()) {
    return router.createUrlTree([changePasswordPath]);
  }
  if (!auth.hasPortalAccess()) {
    void auth.logout(false);
    return router.createUrlTree([loginPath], { queryParams: { noAccess: true } });
  }
  return true;
};

/** For the change-password page: any signed-in user of this portal. */
export const signedInGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isSignedIn() ? true : inject(Router).createUrlTree([auth.config.loginPath]);
};

/** For login pages: a user who is already fully signed in goes straight to the portal. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (auth.isSignedIn() && auth.hasPortalAccess()) {
    const router = inject(Router);
    return router.createUrlTree([auth.mustChangePassword() ? auth.config.changePasswordPath : auth.config.homePath]);
  }
  return true;
};
