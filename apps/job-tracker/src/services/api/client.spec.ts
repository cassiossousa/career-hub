import { HttpResponse, http } from 'msw/http';
import { env } from '../../app/env';
import { MOCK_API_STORAGE_KEY, setMockApiEnabled } from '../../app/mockApi';
import { storageRemoveItem } from '../../app/storage';
import { server } from '../../mocks/server';
import {
  captureRejection,
  expectApiError,
  expectHttpError,
  expectUnreachableError,
} from '../../test/apiError';
import { mockApiJson } from '../../test/TestUtils';
import { apiClient, createApiClient } from './client';
import {
  ApiErrorWrapper,
  HttpError,
  isApiError,
  isHttpError,
  isUnreachableError,
  UnreachableError,
} from './client/errors';

describe('apiClient request construction', () => {
  it('sends JSON headers and a serialized body', async () => {
    let method = '';
    let contentType: string | null = null;
    let accept: string | null = null;
    let bodyText = '';
    server.use(
      http.post('/api/spec/echo', async ({ request }) => {
        method = request.method;
        contentType = request.headers.get('Content-Type');
        accept = request.headers.get('Accept');
        bodyText = await request.text();
        return HttpResponse.json({ ok: true });
      }),
    );

    await apiClient.post('/api/spec/echo', { title: 'Fault Probe' });

    expect(method).toBe('POST');
    expect(contentType).toBe('application/json');
    expect(accept).toBe('application/json');
    expect(JSON.parse(bodyText)).toEqual({ title: 'Fault Probe' });
  });

  it('sends the put method with a serialized body', async () => {
    let method = '';
    let bodyText = '';
    server.use(
      http.put('/api/spec/put-target', async ({ request }) => {
        method = request.method;
        bodyText = await request.text();
        return HttpResponse.json({ updated: true });
      }),
    );

    const response = await apiClient.put('/api/spec/put-target', {
      name: 'Renamed',
    });

    expect(method).toBe('PUT');
    expect(JSON.parse(bodyText)).toEqual({ name: 'Renamed' });
    expect(response.data).toEqual({ updated: true });
  });

  it('sends no body and no content type on get and delete', async () => {
    const bodies: string[] = [];
    const contentTypes: (string | null)[] = [];
    const accepts: (string | null)[] = [];
    server.use(
      http.get('/api/spec/ping', async ({ request }) => {
        bodies.push(await request.text());
        contentTypes.push(request.headers.get('Content-Type'));
        accepts.push(request.headers.get('Accept'));
        return HttpResponse.json({ ok: true });
      }),
      http.delete('/api/spec/thing', async ({ request }) => {
        bodies.push(await request.text());
        contentTypes.push(request.headers.get('Content-Type'));
        accepts.push(request.headers.get('Accept'));
        return HttpResponse.json({ ok: true });
      }),
    );

    await apiClient.get('/api/spec/ping');
    await apiClient.delete('/api/spec/thing');

    expect(bodies).toEqual(['', '']);
    expect(contentTypes).toEqual([null, null]);
    expect(accepts).toEqual(['application/json', 'application/json']);
  });

  it('resolves relative URLs against the page origin', async () => {
    let requestUrl = '';
    server.use(
      http.get('/api/spec/origin', ({ request }) => {
        requestUrl = request.url;
        return HttpResponse.json({ ok: true });
      }),
    );

    await apiClient.get('/api/spec/origin');

    expect(requestUrl).toBe(
      new URL('/api/spec/origin', globalThis.location.origin).toString(),
    );
  });

  it('passes absolute same-origin URLs through unchanged', async () => {
    const absoluteUrl = `${globalThis.location.origin}/api/spec/absolute`;
    let requestUrl = '';
    server.use(
      http.get('/api/spec/absolute', ({ request }) => {
        requestUrl = request.url;
        return HttpResponse.json({ ok: true });
      }),
    );

    await apiClient.get(absoluteUrl);

    expect(requestUrl).toBe(absoluteUrl);
  });

  it('sends no Authorization header while the mock API is enabled', async () => {
    let authHeader: string | null = 'unset';
    server.use(
      http.get('/api/spec/mock-auth', ({ request }) => {
        authHeader = request.headers.get('Authorization');
        return HttpResponse.json({ ok: true });
      }),
    );

    await apiClient.get('/api/spec/mock-auth');

    expect(authHeader).toBeNull();
  });
});

describe('apiClient response mapping', () => {
  it('resolves the parsed JSON body as data', async () => {
    mockApiJson('get', '/api/spec/payload', { probe: { count: 2 } });

    const response = await apiClient.get('/api/spec/payload');

    expect(response.data).toEqual({ probe: { count: 2 } });
  });

  it('resolves data on 201 responses', async () => {
    mockApiJson('post', '/api/spec/created', { id: 7 }, 201);

    const response = await apiClient.post('/api/spec/created', { a: 1 });

    expect(response.data).toEqual({ id: 7 });
  });

  it('resolves null data on 204 responses', async () => {
    server.use(
      http.delete(
        '/api/spec/deleted',
        () => new HttpResponse(null, { status: 204 }),
      ),
    );

    const response = await apiClient.delete('/api/spec/deleted');

    expect(response.data).toBeNull();
  });

  it('resolves null data for empty success bodies', async () => {
    server.use(
      http.get('/api/spec/empty', () => new HttpResponse('', { status: 200 })),
    );

    const response = await apiClient.get('/api/spec/empty');

    expect(response.data).toBeNull();
  });

  it('resolves null data for malformed JSON success bodies', async () => {
    server.use(
      http.get(
        '/api/spec/malformed',
        () =>
          new HttpResponse('{not valid json', {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
      ),
    );

    const response = await apiClient.get('/api/spec/malformed');

    expect(response.data).toBeNull();
  });

  it('resolves null data for whitespace-only success bodies', async () => {
    server.use(
      http.get(
        '/api/spec/whitespace',
        () =>
          new HttpResponse('   ', {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
      ),
    );

    const response = await apiClient.get('/api/spec/whitespace');

    expect(response.data).toBeNull();
  });
});

describe('apiClient error mapping', () => {
  it('wraps error envelopes in ApiError with code, message, details and status', async () => {
    mockApiJson(
      'get',
      '/api/spec/envelope',
      {
        error: {
          code: 'server_error',
          message: 'boom',
          details: { trace: 'abc' },
        },
      },
      500,
    );

    const error = await captureRejection(apiClient.get('/api/spec/envelope'));

    expectApiError(error, {
      code: 'server_error',
      message: 'boom',
      details: { trace: 'abc' },
      status: 500,
    });
  });

  it('maps a not_found envelope to ApiError', async () => {
    mockApiJson(
      'get',
      '/api/spec/missing',
      { error: { code: 'not_found', message: 'Job not found' } },
      404,
    );

    const error = await captureRejection(apiClient.get('/api/spec/missing'));

    expectApiError(error, {
      code: 'not_found',
      message: 'Job not found',
      status: 404,
    });
  });

  it('preserves the error code on rate-limit envelopes', async () => {
    mockApiJson(
      'get',
      '/api/spec/rate-limited',
      { error: { code: 'rate_limited', message: 'Slow down' } },
      429,
    );

    const error = await captureRejection(
      apiClient.get('/api/spec/rate-limited'),
    );

    expectApiError(error, { code: 'rate_limited', message: 'Slow down' });
  });

  it('rejects with HttpError on non-envelope HTTP errors', async () => {
    server.use(
      http.get(
        '/api/spec/plain-500',
        () => new HttpResponse('oops', { status: 500 }),
      ),
    );

    const error = await captureRejection(apiClient.get('/api/spec/plain-500'));

    expectHttpError(error, 500);
  });

  it('rejects with HttpError for JSON bodies without an error key', async () => {
    mockApiJson('get', '/api/spec/no-envelope', { message: 'nope' }, 502);

    const error = await captureRejection(
      apiClient.get('/api/spec/no-envelope'),
    );

    expectHttpError(error, 502);
  });

  it.each([
    ['null error', { error: null }],
    ['string error', { error: 'boom' }],
    ['numeric error', { error: 42 }],
    ['missing message', { error: { code: 'x' } }],
    ['missing code', { error: { message: 'y' } }],
    ['non-string code', { error: { code: 1, message: 'y' } }],
  ])(
    'rejects with HttpError for a malformed envelope (%s)',
    async (_label, body) => {
      mockApiJson('get', '/api/spec/bad-envelope', body, 500);

      const error = await captureRejection(
        apiClient.get('/api/spec/bad-envelope'),
      );

      expectHttpError(error, 500);
    },
  );

  it('rejects with UnreachableError when the network fails', async () => {
    server.use(http.get('/api/spec/network', () => HttpResponse.error()));

    const error = await captureRejection(apiClient.get('/api/spec/network'));

    expectUnreachableError(error);
  });
});

describe('apiClient type guards', () => {
  it('isApiError accepts only ApiErrorWrapper instances', () => {
    expect(
      isApiError(new ApiErrorWrapper({ code: 'x', message: 'y' }, 500)),
    ).toBe(true);
    expect(isApiError(new HttpError(500))).toBe(false);
    expect(isApiError(new UnreachableError())).toBe(false);
    expect(isApiError(new Error('nope'))).toBe(false);
    expect(isApiError(null)).toBe(false);
    expect(isApiError('string')).toBe(false);
    expect(isApiError(undefined)).toBe(false);
  });

  it('isHttpError accepts only HttpError instances', () => {
    expect(isHttpError(new HttpError(500))).toBe(true);
    expect(
      isHttpError(new ApiErrorWrapper({ code: 'x', message: 'y' }, 500)),
    ).toBe(false);
    expect(isHttpError(new UnreachableError())).toBe(false);
    expect(isHttpError(new Error('nope'))).toBe(false);
    expect(isHttpError(null)).toBe(false);
    expect(isHttpError('string')).toBe(false);
    expect(isHttpError(undefined)).toBe(false);
  });

  it('isUnreachableError accepts only UnreachableError instances', () => {
    expect(isUnreachableError(new UnreachableError())).toBe(true);
    expect(
      isUnreachableError(new ApiErrorWrapper({ code: 'x', message: 'y' }, 500)),
    ).toBe(false);
    expect(isUnreachableError(new HttpError(500))).toBe(false);
    expect(isUnreachableError(new Error('nope'))).toBe(false);
    expect(isUnreachableError(null)).toBe(false);
    expect(isUnreachableError('string')).toBe(false);
    expect(isUnreachableError(undefined)).toBe(false);
  });
});

describe('createApiClient configuration', () => {
  it('sends the Authorization header and resolves against the configured apiUrl', async () => {
    const client = createApiClient({
      apiUrl: 'https://api.example.test',
      apiKey: 'spec-key',
    });
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'authorization, content-type',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    };
    let requestUrl = '';
    let authHeader: string | null = null;
    server.use(
      http.options(
        'https://api.example.test/api/spec/live-url',
        () => new HttpResponse(null, { status: 204, headers: corsHeaders }),
      ),
      http.get('https://api.example.test/api/spec/live-url', ({ request }) => {
        requestUrl = request.url;
        authHeader = request.headers.get('Authorization');
        return HttpResponse.json({ ok: true }, { headers: corsHeaders });
      }),
    );

    const response = await client.get('/api/spec/live-url');

    expect(requestUrl).toBe('https://api.example.test/api/spec/live-url');
    expect(authHeader).toBe('Bearer spec-key');
    expect(response.data).toEqual({ ok: true });
  });

  it('resolves against the page origin and omits auth when config is empty', async () => {
    const client = createApiClient({ apiUrl: '', apiKey: '' });
    let requestUrl = '';
    let authHeader: string | null = 'unset';
    server.use(
      http.get('/api/spec/origin-config', ({ request }) => {
        requestUrl = request.url;
        authHeader = request.headers.get('Authorization');
        return HttpResponse.json({ ok: true });
      }),
    );

    await client.get('/api/spec/origin-config');

    expect(requestUrl).toBe(
      new URL('/api/spec/origin-config', globalThis.location.origin).toString(),
    );
    expect(authHeader).toBeNull();
  });

  it('sends every verb through the transport with its payload', async () => {
    const verbsUrl = '/api/spec/verbs';
    const client = createApiClient({ apiUrl: '', apiKey: '' });
    const seen: string[] = [];
    server.use(
      http.get(verbsUrl, () => {
        seen.push('GET');
        return HttpResponse.json({ ok: true });
      }),
      http.post(verbsUrl, async ({ request }) => {
        seen.push(`POST ${await request.text()}`);
        return HttpResponse.json({ ok: true });
      }),
      http.put(verbsUrl, async ({ request }) => {
        seen.push(`PUT ${await request.text()}`);
        return HttpResponse.json({ ok: true });
      }),
      http.patch(verbsUrl, async ({ request }) => {
        seen.push(`PATCH ${await request.text()}`);
        return HttpResponse.json({ ok: true });
      }),
      http.delete(verbsUrl, () => {
        seen.push('DELETE');
        return HttpResponse.json({ ok: true });
      }),
    );

    await client.get(verbsUrl);
    await client.post(verbsUrl, { n: 1 });
    await client.put(verbsUrl, { n: 2 });
    await client.patch(verbsUrl, { n: 3 });
    await client.delete(verbsUrl);

    expect(seen).toEqual([
      'GET',
      'POST {"n":1}',
      'PUT {"n":2}',
      'PATCH {"n":3}',
      'DELETE',
    ]);
  });
});

describe('apiClient singleton', () => {
  afterEach(() => {
    storageRemoveItem(MOCK_API_STORAGE_KEY);
    jest.resetModules();
  });

  it('builds with live config when the mock override is off', async () => {
    setMockApiEnabled(false);
    jest.resetModules();
    const { apiClient: liveApiClient } = await import('./client');

    let authHeader: string | null = null;
    server.use(
      http.get('/api/spec/live-singleton', ({ request }) => {
        authHeader = request.headers.get('Authorization');
        return HttpResponse.json({ ok: true });
      }),
    );

    await liveApiClient.get('/api/spec/live-singleton');

    expect(authHeader).toBe(`Bearer ${env.apiKey}`);
  });
});
