import { UnreachableError } from './errors';
import { parseBody, resolveUrl, toRequestError } from './response';
import type { ApiClientConfig, ApiResponse } from './types';

type Resolve<T> = (value: ApiResponse<T>) => void;
type Reject = (reason: Error) => void;

interface XhrCall {
  config: ApiClientConfig;
  method: string;
  url: string;
  body: unknown;
}

function openXhr(xhr: XMLHttpRequest, call: XhrCall): void {
  xhr.open(call.method, resolveUrl(call.config.apiUrl, call.url));
}

function setAcceptHeader(xhr: XMLHttpRequest): void {
  xhr.setRequestHeader('Accept', 'application/json');
}

function setJsonContentType(xhr: XMLHttpRequest, hasBody: boolean): void {
  if (hasBody) {
    xhr.setRequestHeader('Content-Type', 'application/json');
  }
}

function setAuthHeader(xhr: XMLHttpRequest, apiKey: string): void {
  if (apiKey !== '') {
    xhr.setRequestHeader('Authorization', `Bearer ${apiKey}`);
  }
}

function configureXhr(xhr: XMLHttpRequest, call: XhrCall): void {
  openXhr(xhr, call);
  setAcceptHeader(xhr);
  setJsonContentType(xhr, call.body !== undefined);
  setAuthHeader(xhr, call.config.apiKey);
}

function isSuccessStatus(status: number): boolean {
  return status >= 200 && status < 300;
}

function rejectUnreachable(reject: Reject): void {
  reject(new UnreachableError());
}

function resolveSuccess<T>(data: unknown, resolve: Resolve<T>): void {
  resolve({ data: data as T });
}

function rejectFailure(
  xhr: XMLHttpRequest,
  data: unknown,
  reject: Reject,
): void {
  reject(toRequestError(xhr.status, data));
}

function settleResponse<T>(
  xhr: XMLHttpRequest,
  resolve: Resolve<T>,
  reject: Reject,
): void {
  const data = parseBody(xhr.responseText);
  if (isSuccessStatus(xhr.status)) {
    resolveSuccess(data, resolve);
    return;
  }
  rejectFailure(xhr, data, reject);
}

// Status 0 means no HTTP response was received (MSW network-error
// mocks surface this way under XHR).
function settleLoad<T>(
  xhr: XMLHttpRequest,
  resolve: Resolve<T>,
  reject: Reject,
): void {
  if (xhr.status === 0) {
    rejectUnreachable(reject);
    return;
  }
  settleResponse(xhr, resolve, reject);
}

function attachLoadListener<T>(
  xhr: XMLHttpRequest,
  resolve: Resolve<T>,
  reject: Reject,
): void {
  xhr.addEventListener('load', () => {
    settleLoad(xhr, resolve, reject);
  });
}

function attachErrorListener(xhr: XMLHttpRequest, reject: Reject): void {
  xhr.addEventListener('error', () => {
    rejectUnreachable(reject);
  });
}

function sendXhr(xhr: XMLHttpRequest, body: unknown): void {
  xhr.send(body === undefined ? null : JSON.stringify(body));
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
    const call: XhrCall = { config, method, url, body };
    configureXhr(xhr, call);
    attachLoadListener(xhr, resolve, reject);
    attachErrorListener(xhr, reject);
    sendXhr(xhr, body);
  });
}
