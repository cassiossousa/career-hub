import {
  CompressionStream,
  DecompressionStream,
  ReadableStream,
  TransformStream,
  WritableStream,
} from 'node:stream/web';
import { TextDecoder, TextEncoder } from 'node:util';
import { Headers } from 'headers-polyfill';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

// node:stream/web streams are not assignable to the DOM BodyInit union, so
// intercepted bodies are stored verbatim and narrowed at use.
type AnyBodyInit = BodyInit | ReadableStream<Uint8Array> | null | undefined;
type PolyfillRequestInit = Omit<RequestInit, 'body'> & { body?: AnyBodyInit };

// The fetch polyfill only needs to satisfy MSW's JSON/string response bodies;
// multipart bodies are out of scope for these mocks.
function syncBodyToText(body: BodyInit | null | undefined): string {
  if (body == null) return '';
  if (typeof body === 'string') return body;
  if (body instanceof URLSearchParams) return body.toString();
  if (body instanceof ArrayBuffer) return decoder.decode(body);
  if (ArrayBuffer.isView(body))
    return decoder.decode(
      new Uint8Array(body.buffer, body.byteOffset, body.byteLength),
    );
  return '';
}

async function streamToText(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
  }
  const merged = new Uint8Array(
    chunks.reduce((total, chunk) => total + chunk.length, 0),
  );
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  return decoder.decode(merged);
}

async function bodyToText(body: AnyBodyInit): Promise<string> {
  if (body instanceof ReadableStream) return streamToText(body);
  if (typeof Blob !== 'undefined' && body instanceof Blob) {
    return body.text();
  }
  return syncBodyToText(body);
}

// MSW re-wraps intercepted requests/responses through `body`, so the getter
// must vend a fresh stream per access; incoming streams are teed in the
// constructor so `clone()` and the original can each be consumed once.
function bodyToStream(body: AnyBodyInit): ReadableStream<Uint8Array> | null {
  if (body == null) return null;
  if (body instanceof ReadableStream) return body;
  if (typeof Blob !== 'undefined' && body instanceof Blob) {
    return new ReadableStream<Uint8Array>({
      async start(controller) {
        controller.enqueue(new Uint8Array(await body.arrayBuffer()));
        controller.close();
      },
    });
  }
  const bytes = encoder.encode(syncBodyToText(body));
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
}

// jsdom lacks fetch globals; MSW evaluates `class HttpResponse extends Response`
// at module load, so minimal spec-shaped Request/Response must exist first.
// The mocks only produce JSON/string bodies, which this covers.

abstract class PolyfillBody {
  bodyUsed = false;
  protected rawBody: AnyBodyInit;
  private spareBody: AnyBodyInit = null;
  private textCache: Promise<string> | null = null;

  protected constructor(body: AnyBodyInit) {
    this.rawBody = body ?? null;
    if (this.rawBody instanceof ReadableStream) {
      const [self, spare] = this.rawBody.tee();
      this.rawBody = self;
      this.spareBody = spare;
    }
  }

  bodyForClone(): AnyBodyInit {
    const body = this.spareBody ?? this.rawBody;
    if (body instanceof ReadableStream) {
      const [clone, spare] = body.tee();
      this.spareBody = spare;
      return clone;
    }
    return body;
  }

  get body(): ReadableStream<Uint8Array> | null {
    return bodyToStream(this.rawBody);
  }

  text(): Promise<string> {
    this.bodyUsed = true;
    this.textCache ??= bodyToText(this.rawBody);
    return this.textCache;
  }

  json(): Promise<unknown> {
    return this.text().then((text) => JSON.parse(text) as unknown);
  }

  arrayBuffer(): Promise<ArrayBuffer> {
    return this.text().then((text) => {
      const buf = encoder.encode(text);
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    });
  }
}

class PolyfillResponse extends PolyfillBody {
  readonly status: number;
  readonly statusText: string;
  readonly headers: Headers;
  readonly ok: boolean;
  type: ResponseType = 'default';
  readonly redirected = false;
  url = '';

  constructor(body?: AnyBodyInit, init: ResponseInit = {}) {
    super(body);
    this.status = init.status ?? 200;
    this.statusText = init.statusText ?? '';
    this.headers = new Headers(init.headers);
    this.ok = this.status >= 200 && this.status < 300;
  }

  clone(): PolyfillResponse {
    return new PolyfillResponse(this.bodyForClone(), {
      status: this.status,
      statusText: this.statusText,
      headers: Array.from(this.headers.entries()),
    });
  }

  static json(data: unknown, init: ResponseInit = {}): PolyfillResponse {
    const headers = new Headers(init.headers);
    if (!headers.has('content-type')) {
      headers.set('content-type', 'application/json');
    }
    return new PolyfillResponse(JSON.stringify(data), {
      ...init,
      headers: Array.from(headers.entries()),
    });
  }

  static error(): PolyfillResponse {
    const response = new PolyfillResponse(null, { status: 0, statusText: '' });
    response.type = 'error';
    return response;
  }
}

function inheritedRequestBody(
  input: string | URL | Request,
  init: PolyfillRequestInit,
): AnyBodyInit {
  if ('body' in init) return init.body;
  return input instanceof PolyfillRequest ? input.bodyForClone() : null;
}

function requestUrl(input: string | URL | Request): string {
  if (typeof input === 'string') return input;
  return input instanceof URL ? input.href : input.url;
}

class PolyfillRequest extends PolyfillBody {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly credentials = 'same-origin';
  readonly mode = 'cors';
  readonly signal: AbortSignal;

  constructor(input: string | URL | Request, init: PolyfillRequestInit = {}) {
    super(inheritedRequestBody(input, init) ?? null);
    this.url = requestUrl(input);
    this.method = init.method ?? 'GET';
    this.headers = new Headers(init.headers);
    // MSW's node interceptor attaches abort listeners to request.signal.
    this.signal = init.signal ?? new AbortController().signal;
  }

  clone(): PolyfillRequest {
    return new PolyfillRequest(this.url, {
      method: this.method,
      headers: Array.from(this.headers.entries()),
      body: this.bodyForClone(),
    });
  }
}

// msw's websocket channel is unused by these mocks; a no-op stub satisfies
// its module-level `new BroadcastChannel(...)` under jsdom.
class StubBroadcastChannel {
  onmessage: ((event: MessageEvent) => void) | null = null;
  onmessageerror: ((event: MessageEvent) => void) | null = null;
  constructor(public name: string) {}
  postMessage(): void {}
  close(): void {}
  addEventListener(): void {}
  removeEventListener(): void {}
}

Object.assign(globalThis, {
  BroadcastChannel: StubBroadcastChannel,
  Headers,
  Request: PolyfillRequest,
  Response: PolyfillResponse,
  TextEncoder,
  TextDecoder,
  ReadableStream,
  WritableStream,
  TransformStream,
  CompressionStream,
  DecompressionStream,
  atob: (data: string) => Buffer.from(data, 'base64').toString('binary'),
  btoa: (data: string) => Buffer.from(data, 'binary').toString('base64'),
});

// jsdom lacks matchMedia; MUI useMediaQuery calls it during render.
// The DOM lib types claim it always exists, so widen the window type first.
const win = window as Window & {
  matchMedia?: (query: string) => MediaQueryList;
};
if (typeof win.matchMedia !== 'function') {
  // jsdom consumers only need the matchMedia shape; the deprecated
  // addListener/removeListener members are required by the MediaQueryList
  // type, so they are supplied as untyped no-ops.
  const deprecatedMqlListeners = {
    addListener: () => {},
    removeListener: () => {},
  };
  win.matchMedia = (query: string): MediaQueryList => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
    ...deprecatedMqlListeners,
  });
}
