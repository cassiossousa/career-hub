import { ApiErrorWrapper, HttpError } from './errors';
import type { ApiError } from './types';

export function parseBody(text: string): unknown {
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

export function toRequestError(status: number, data: unknown): Error {
  const envelope = isRecord(data) ? data['error'] : undefined;
  return isApiErrorPayload(envelope)
    ? new ApiErrorWrapper(envelope, status)
    : new HttpError(status);
}

// Resolve to an absolute URL so the configured apiUrl origin is honored
// even when the page is served from a different one.
export function resolveUrl(apiUrl: string, url: string): string {
  const base = apiUrl === '' ? globalThis.location.origin : apiUrl;
  return new URL(url, base).toString();
}
