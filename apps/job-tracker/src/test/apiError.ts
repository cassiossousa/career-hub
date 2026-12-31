import {
  type ApiErrorWrapper,
  isApiError,
  isHttpError,
  isUnreachableError,
} from '../services/api/client/errors';

/** Resolves with the rejection reason, or null when the promise resolves. */
export async function captureRejection(
  promise: Promise<unknown>,
): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  return null;
}

export interface ExpectedApiError {
  code?: string;
  message?: string;
  details?: unknown;
  status?: number;
}

function assertApiErrorFields(
  error: ApiErrorWrapper,
  expected: ExpectedApiError,
): void {
  if (expected.code !== undefined) {
    expect(error.code).toBe(expected.code);
  }
  if (expected.message !== undefined) {
    expect(error.message).toBe(expected.message);
  }
  if (expected.status !== undefined) {
    expect(error.status).toBe(expected.status);
  }
  if ('details' in expected) {
    expect(error.details).toEqual(expected.details);
  }
}

/** Asserts the rejection is an ApiErrorWrapper and checks the given fields. */
export function expectApiError(
  error: unknown,
  expected: ExpectedApiError = {},
): void {
  expect(isApiError(error)).toBe(true);
  if (!isApiError(error)) return;
  expect(error.name).toBe('ApiError');
  expect(error).toBeInstanceOf(Error);
  expect(isHttpError(error)).toBe(false);
  expect(isUnreachableError(error)).toBe(false);
  assertApiErrorFields(error, expected);
}

export async function expectApiErrorCode(
  promise: Promise<unknown>,
  code: string,
): Promise<void> {
  expectApiError(await captureRejection(promise), { code });
}

/** Asserts the rejection is an HttpError for a non-envelope error response. */
export function expectHttpError(error: unknown, status?: number): void {
  expect(isHttpError(error)).toBe(true);
  if (!isHttpError(error)) return;
  expect(error.name).toBe('HttpError');
  expect(error).toBeInstanceOf(Error);
  expect(isApiError(error)).toBe(false);
  expect(isUnreachableError(error)).toBe(false);
  if (status !== undefined) {
    expect(error.status).toBe(status);
    expect(error.message).toBe(`Request failed with status ${status}`);
  }
}

/** Asserts the rejection is an UnreachableError (transport-level failure). */
export function expectUnreachableError(error: unknown): void {
  expect(isUnreachableError(error)).toBe(true);
  if (!isUnreachableError(error)) return;
  expect(error.name).toBe('UnreachableError');
  expect(error.message).toBe('Network request failed');
  expect(isApiError(error)).toBe(false);
  expect(isHttpError(error)).toBe(false);
}
