import { env } from '../../app/env';
import { isMockApiEnabled } from '../../app/mockApi';

interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

interface ApiResponse<T> {
  data: T;
}

export interface ApiClientConfig {
  /** API origin; empty string resolves requests against the page origin. */
  apiUrl: string;
  /** Sent as `Authorization: Bearer <apiKey>`; empty string omits the header. */
  apiKey: string;
}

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

function parseBody(text: string): unknown {
  if (text === '') return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

// The envelope is only trusted when code and message are strings; anything
// else (null, primitives, partial shapes) falls back to HttpError instead of
// constructing a broken ApiErrorWrapper.
function isApiErrorPayload(value: unknown): value is ApiError {
  return (
    isRecord(value) &&
    typeof value['code'] === 'string' &&
    typeof value['message'] === 'string'
  );
}

function toRequestError(status: number, data: unknown): Error {
  const envelope = isRecord(data) ? data['error'] : undefined;
  return isApiErrorPayload(envelope)
    ? new ApiErrorWrapper(envelope, status)
    : new HttpError(status);
}

// Resolve to an absolute URL so the configured apiUrl origin is honored
// even when the page is served from a different one.
function resolveUrl(apiUrl: string, url: string): string {
  const base = apiUrl === '' ? globalThis.location.origin : apiUrl;
  return new URL(url, base).toString();
}

// XHR keeps the client dependency-free and gives MSW a transport it
// intercepts in both the browser (msw/browser) and Jest (msw/node) setups.
function request<T>(
  config: ApiClientConfig,
  method: string,
  url: string,
  body?: unknown,
): Promise<ApiResponse<T>> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, resolveUrl(config.apiUrl, url));
    xhr.setRequestHeader('Accept', 'application/json');
    if (body !== undefined) {
      xhr.setRequestHeader('Content-Type', 'application/json');
    }
    if (config.apiKey !== '') {
      xhr.setRequestHeader('Authorization', `Bearer ${config.apiKey}`);
    }
    xhr.addEventListener('load', () => {
      // Status 0 means no HTTP response was received (MSW network-error
      // mocks surface this way under XHR).
      if (xhr.status === 0) {
        reject(new UnreachableError());
        return;
      }
      const data = parseBody(xhr.responseText);
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({ data: data as T });
        return;
      }
      reject(toRequestError(xhr.status, data));
    });
    xhr.addEventListener('error', () => {
      reject(new UnreachableError());
    });
    xhr.send(body === undefined ? null : JSON.stringify(body));
  });
}

/**
 * The config-injected factory mirrors axios.create/ofetch createFetch so
 * specs exercise live-mode branches without module resets.
 * @internal Only specs construct clients directly; production uses the
 * apiClient singleton below.
 */
export function createApiClient(config: ApiClientConfig) {
  return {
    get: <T = unknown>(url: string) => request<T>(config, 'GET', url),
    post: <T = unknown>(url: string, data?: unknown) =>
      request<T>(config, 'POST', url, data),
    put: <T = unknown>(url: string, data?: unknown) =>
      request<T>(config, 'PUT', url, data),
    patch: <T = unknown>(url: string, data?: unknown) =>
      request<T>(config, 'PATCH', url, data),
    delete: <T = unknown>(url: string) => request<T>(config, 'DELETE', url),
  };
}

const usingMockApi = isMockApiEnabled(env);

export const apiClient = createApiClient(
  usingMockApi
    ? { apiUrl: '', apiKey: '' }
    : { apiUrl: env.apiUrl, apiKey: env.apiKey },
);
