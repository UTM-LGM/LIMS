import { Injectable, inject } from '@angular/core';
import { AuthResponse } from '../api/models';
import { LIMS_PORTAL_CONFIG } from '../api/portal-config';

interface StoredToken {
  token: string;
  expiresAt: string;
}

/**
 * Where tokens live (docs/sharedContract.md §3.1):
 * - access token: memory + sessionStorage, so a page reload keeps the session;
 * - refresh token: localStorage only with "remember me", otherwise sessionStorage.
 */
@Injectable({ providedIn: 'root' })
export class TokenStore {
  private readonly prefix = inject(LIMS_PORTAL_CONFIG).storagePrefix;
  private access: StoredToken | null = null;

  private get accessKey() {
    return `${this.prefix}.accessToken`;
  }

  private get refreshKey() {
    return `${this.prefix}.refreshToken`;
  }

  /** Saves a new token pair. When `rememberMe` is omitted, keeps the current choice. */
  save(response: AuthResponse, rememberMe?: boolean): void {
    const remember = rememberMe ?? this.isRemembered();
    this.access = { token: response.accessToken, expiresAt: response.accessTokenExpiresAt };
    sessionStorage.setItem(this.accessKey, JSON.stringify(this.access));

    const refresh = JSON.stringify({ token: response.refreshToken, expiresAt: response.refreshTokenExpiresAt });
    if (remember) {
      localStorage.setItem(this.refreshKey, refresh);
      sessionStorage.removeItem(this.refreshKey);
    } else {
      sessionStorage.setItem(this.refreshKey, refresh);
      localStorage.removeItem(this.refreshKey);
    }
  }

  /** Access token if present and not about to expire. */
  accessToken(): string | null {
    const access = this.access ?? read(sessionStorage, this.accessKey);
    if (!access) {
      return null;
    }
    this.access = access;
    return Date.parse(access.expiresAt) - Date.now() > 15_000 ? access.token : null;
  }

  /** Access token even if expired; the interceptor refreshes on 401. */
  rawAccessToken(): string | null {
    return (this.access ?? read(sessionStorage, this.accessKey))?.token ?? null;
  }

  refreshToken(): string | null {
    const stored = read(sessionStorage, this.refreshKey) ?? read(localStorage, this.refreshKey);
    if (!stored || Date.parse(stored.expiresAt) <= Date.now()) {
      return null;
    }
    return stored.token;
  }

  isRemembered(): boolean {
    return localStorage.getItem(this.refreshKey) !== null;
  }

  clear(): void {
    this.access = null;
    sessionStorage.removeItem(this.accessKey);
    sessionStorage.removeItem(this.refreshKey);
    localStorage.removeItem(this.refreshKey);
  }
}

function read(storage: Storage, key: string): StoredToken | null {
  const raw = storage.getItem(key);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as StoredToken;
    return typeof parsed.token === 'string' && typeof parsed.expiresAt === 'string' ? parsed : null;
  } catch {
    return null;
  }
}
