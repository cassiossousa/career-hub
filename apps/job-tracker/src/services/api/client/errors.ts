import type { ApiError } from './types';

export class ApiErrorWrapper extends Error {
  code: string;
  details?: unknown;
  status: number;

  constructor(apiError: ApiError, status: number) {
    super(apiError.message);
    this.name = 'ApiError';
    this.code = apiError.code;
    this.details = apiError.details;
    this.status = status;
  }
}

/**
 * An HTTP response arrived but carried no usable error envelope.
 * @internal Only specs and test helpers reference the class directly.
 */
export class HttpError extends Error {
  status: number;

  constructor(status: number) {
    super(`Request failed with status ${status}`);
    this.name = 'HttpError';
    this.status = status;
  }
}

/** The request never reached the server (DNS, offline, CORS, aborted). */
export class UnreachableError extends Error {
  constructor() {
    super('Network request failed');
    this.name = 'UnreachableError';
  }
}

export function isApiError(error: unknown): error is ApiErrorWrapper {
  return error instanceof ApiErrorWrapper;
}

/**
 * @internal Test seam - production code only sees errors through the
 * apiClient singleton and the isApiError/isUnreachableError guards.
 */
export function isHttpError(error: unknown): error is HttpError {
  return error instanceof HttpError;
}

export function isUnreachableError(error: unknown): error is UnreachableError {
  return error instanceof UnreachableError;
}
