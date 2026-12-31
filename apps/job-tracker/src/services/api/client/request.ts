import { UnreachableError } from './errors';
import { parseBody, resolveUrl, toRequestError } from './response';
import type { ApiClientConfig, ApiResponse } from './types';

type Resolve<T> = (value: ApiResponse<T>) => void;
type Reject = (reason: Error) => void;

function configureXhr(
  xhr: XMLHttpRequest,
  config: ApiClientConfig,
  method: string,
  url: string,
  body: unknown,
): void {
  xhr.open(method, resolveUrl(config.apiUrl, url));
  xhr.setRequestHeader('Accept', 'application/json');
  if (body !== undefined) {
    xhr.setRequestHeader('Content-Type', 'application/json');
  }
  if (config.apiKey !== '') {
    xhr.setRequestHeader('Authorization', `Bearer ${config.apiKey}`);
  }
}

function isSuccessStatus(status: number): boolean {
  return status >= 200 && status < 300;
}

function settleLoad<T>(
  xhr: XMLHttpRequest,
  resolve: Resolve<T>,
  reject: Reject,
): void {
  // Status 0 means no HTTP response was received (MSW network-error
  // mocks surface this way under XHR).
  if (xhr.status === 0) {
    reject(new UnreachableError());
    return;
  }
  const data = parseBody(xhr.responseText);
  if (isSuccessStatus(xhr.status)) {
    resolve({ data: data as T });
    return;
  }
  reject(toRequestError(xhr.status, data));
}

// XHR keeps the client dependency-free and gives MSW a transport it
// intercepts in both the browser (msw/browser) and Jest (msw/node) setups.
export function request<T>(
  config: ApiClientConfig,
  method: string,
  url: string,
  body?: unknown,
): Promise<ApiResponse<T>> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    configureXhr(xhr, config, method, url, body);
    xhr.addEventListener('load', () => settleLoad(xhr, resolve, reject));
    xhr.addEventListener('error', () => {
      reject(new UnreachableError());
    });
    xhr.send(body === undefined ? null : JSON.stringify(body));
  });
}
