import { HttpErrorResponse } from '@angular/common/http';

/** RFC 7807 problem as returned by the API (docs/sharedContract.md §2.1). Switch on `code`, never on `title`. */
export interface ApiProblem {
  status: number;
  code?: string;
  title?: string;
  detail?: string;
  /** Field errors keyed by camelCase request field. Key "" = not tied to one field. */
  errors?: Record<string, string[]>;
  traceId?: string;
}

/** Turns anything thrown by HttpClient (or our own code) into an ApiProblem. */
export function toApiProblem(error: unknown): ApiProblem {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) {
      return {
        status: 0,
        code: 'network_error',
        detail: 'Cannot reach the server. Check your connection and try again.',
      };
    }
    const body = typeof error.error === 'object' && error.error !== null ? (error.error as Partial<ApiProblem>) : {};
    return { ...body, status: error.status };
  }
  if (error instanceof Error && error.name === 'TimeoutError') {
    return { status: 0, code: 'network_error', detail: 'The server took too long to respond. Please try again.' };
  }
  if (isApiProblem(error)) {
    return error;
  }
  return { status: 500, detail: 'Something went wrong. Please try again.' };
}

export function isApiProblem(value: unknown): value is ApiProblem {
  return typeof value === 'object' && value !== null && typeof (value as ApiProblem).status === 'number';
}

/** First message for one field, if any. */
export function fieldError(problem: ApiProblem | null | undefined, field: string): string | undefined {
  return problem?.errors?.[field]?.[0];
}

/** All field messages, flattened, for showing in one alert. */
export function allFieldErrors(problem: ApiProblem | null | undefined): string[] {
  return Object.values(problem?.errors ?? {}).flat();
}

/** A message suitable for a form-level alert. */
export function problemMessage(problem: ApiProblem, fallback = 'Something went wrong. Please try again.'): string {
  switch (problem.code) {
    case 'rate_limited':
      return 'Too many attempts. Please wait a minute and try again.';
    case 'account_inactive':
      return 'This account has been deactivated. Please contact BKPT.';
    case 'network_error':
      return problem.detail ?? fallback;
  }
  const fields = allFieldErrors(problem);
  if (fields.length > 0) {
    return fields.join(' ');
  }
  if (problem.status >= 500 && problem.traceId) {
    return `${fallback} (Reference: ${problem.traceId})`;
  }
  return problem.detail ?? fallback;
}
