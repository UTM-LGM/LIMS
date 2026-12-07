import { InjectionToken } from '@angular/core';
import { RoleName, UserType } from './models';

export interface LimsPortalConfig {
  /** API origin without a trailing slash, e.g. http://localhost:5189 or a Dev Tunnel URL. */
  apiBaseUrl: string;
  /** Which kind of account may sign in to this portal. */
  userType: UserType;
  /** The user needs at least one of these roles to use the portal. */
  allowedRoles: RoleName[];
  /** Route paths inside this portal. */
  loginPath: string;
  homePath: string;
  changePasswordPath: string;
  /** Prefix for keys in browser storage. */
  storagePrefix: string;
}

export const LIMS_PORTAL_CONFIG = new InjectionToken<LimsPortalConfig>('LIMS_PORTAL_CONFIG');

/** Password rule from docs/sharedContract.md §3.5. The server is still authoritative. */
export function passwordPolicyError(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must contain an upper-case letter, a lower-case letter and a digit.';
  }
  return null;
}
