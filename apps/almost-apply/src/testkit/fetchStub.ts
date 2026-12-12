/**
 * Route-table fetch stub for unit tests. Lives outside spec globs so
 * no-direct-fetch-stub does not apply; specs call installFetchStub() and
 * register routes with stub.respond(match, body, status?). Any fetch whose
 * URL matches no route rejects loudly - silent passthrough or catch-all
 * stubs are how fake tests get written.
 */

type FetchInput = RequestInfo | URL;

export interface FetchStubRoutes {
  respond(match: string, body: unknown, status?: number): void;
  respondWith(match: string, impl: () => Promise<Response> | Response): void;
}

export type FetchStub = jest.MockedFunction<typeof fetch> & FetchStubRoutes;

export function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Error',
    json: () => Promise.resolve(body),
  } as Response;
}

function requestUrl(input: FetchInput): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

export function installFetchStub(): FetchStub {
  const routes: Array<{
    match: string;
    respond: () => Promise<Response>;
  }> = [];
  const originalFetch = globalThis.fetch;

  const stub = jest.fn((input: FetchInput): Promise<Response> => {
    const url = requestUrl(input);
    const route = routes.find((r) => url.includes(r.match));
    if (route === undefined) {
      return Promise.reject(new Error(`unstubbed fetch: ${url}`));
    }
    return route.respond();
  });

  beforeEach(() => {
    routes.length = 0;
    stub.mockClear();
    globalThis.fetch = stub;
  });
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  return Object.assign(stub, {
    respond(match: string, body: unknown, status = 200): void {
      routes.push({
        match,
        respond: () => Promise.resolve(jsonResponse(body, status)),
      });
    },
    respondWith(match: string, impl: () => Promise<Response> | Response): void {
      routes.push({ match, respond: () => Promise.resolve(impl()) });
    },
  });
}
