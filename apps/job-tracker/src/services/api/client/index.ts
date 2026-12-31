import { env } from '../../../app/env';
import { isMockApiEnabled } from '../../../app/mockApi';
import { request } from './request';
import type { ApiClientConfig } from './types';

export {
  ApiErrorWrapper,
  HttpError,
  isApiError,
  isHttpError,
  isUnreachableError,
  UnreachableError,
} from './errors';
export type { ApiClientConfig } from './types';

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
