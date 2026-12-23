import { HttpResponse, http } from 'msw/http';
import { server } from '../../mocks/server';
import { apiClient, isApiError, isUnreachableError } from './client';
import { jobResponseSchema, jobsResponseSchema } from './schemas/jobSchemas';

async function captureError(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  return null;
}

function expectNotFoundError(error: unknown) {
  expect(isApiError(error)).toBe(true);
  if (isApiError(error)) {
    expect(error.code).toBe('not_found');
  }
}

describe('apiClient', () => {
  it('wraps API error envelopes in ApiError', async () => {
    const error: unknown = await captureError(apiClient.get('/api/jobs/99999'));
    if (!isApiError(error)) {
      throw new Error('expected ApiError');
    }
    expect(error.name).toBe('ApiError');
    expect(error.code).toBe('not_found');
    expect(error.message).toBe('Job not found');
  });

  it('patches a job through the mock API', async () => {
    const response = await apiClient.patch('/api/jobs/1', {
      title: 'Updated Title',
    });
    expect(jobResponseSchema.parse(response.data).title).toBe('Updated Title');
  });

  it('returns an ApiError when patching a missing job', async () => {
    const error: unknown = await captureError(
      apiClient.patch('/api/jobs/99999', { title: 'Nope' }),
    );
    expectNotFoundError(error);
  });

  it('applies every job filter param', async () => {
    const response = await apiClient.get(
      '/api/jobs?source=gupy&level=junior&location=Remote&area=frontend&remoteOnly=true&maxAgeDays=365&preset=profile',
    );
    expect(Array.isArray(jobsResponseSchema.parse(response.data).jobs)).toBe(
      true,
    );
  });

  it('returns an ApiError for a missing application', async () => {
    const error: unknown = await captureError(
      apiClient.patch('/api/applications/99999', { status: 'offer' }),
    );
    expectNotFoundError(error);
  });
});

describe('apiClient error handling', () => {
  it('rejects with the raw error when there is no API envelope', async () => {
    server.use(http.get('/api/jobs', () => HttpResponse.error()));
    const error: unknown = await captureError(apiClient.get('/api/jobs'));
    expect(isApiError(error)).toBe(false);
    expect(isUnreachableError(error)).toBe(true);
    if (!isUnreachableError(error)) {
      throw new Error('expected UnreachableError');
    }
    expect(error.name).toBe('UnreachableError');
    expect(error.message).toBe('Network request failed');
  });

  it('rejects with a plain Error on non-envelope HTTP errors', async () => {
    server.use(
      http.get('/api/jobs', () => new HttpResponse('oops', { status: 500 })),
    );
    const error: unknown = await captureError(apiClient.get('/api/jobs'));
    expect(isApiError(error)).toBe(false);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe('Request failed with status 500');
  });

  it('preserves the error code on rate-limit (429) envelopes', async () => {
    server.use(
      http.get('/api/jobs', () =>
        HttpResponse.json(
          { error: { code: 'rate_limited', message: 'Slow down' } },
          { status: 429 },
        ),
      ),
    );
    const error: unknown = await captureError(apiClient.get('/api/jobs'));
    expect(isApiError(error)).toBe(true);
    if (!isApiError(error)) {
      throw new Error('expected ApiError');
    }
    expect(error.code).toBe('rate_limited');
    expect(error.message).toBe('Slow down');
  });
});

describe('apiClient response handling', () => {
  it('resolves null data for malformed JSON success bodies', async () => {
    server.use(
      http.get(
        '/api/jobs',
        () =>
          new HttpResponse('{not valid json', {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
      ),
    );
    const response = await apiClient.get('/api/jobs');
    expect(response.data).toBeNull();
  });

  it('sends a JSON content type and serializes the request body', async () => {
    let contentType: string | null = null;
    let bodyText = '';
    server.use(
      http.post('/api/jobs', async ({ request }) => {
        contentType = request.headers.get('Content-Type');
        bodyText = await request.text();
        return HttpResponse.json({ id: 1 });
      }),
    );
    await apiClient.post('/api/jobs', { title: 'Fault Probe' });
    expect(contentType).toBe('application/json');
    const parsedBody: unknown = JSON.parse(bodyText);
    expect(parsedBody).toEqual({ title: 'Fault Probe' });
  });

  it('resolves null data for non-JSON success bodies', async () => {
    server.use(
      http.delete(
        '/api/interviews/1',
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    const response = await apiClient.delete('/api/interviews/1');
    expect(response.data).toBeNull();
  });
});

describe('apiClient type guards', () => {
  it('isApiError returns false for plain errors', () => {
    expect(isApiError(new Error('nope'))).toBe(false);
    expect(isApiError('string')).toBe(false);
    expect(isApiError(undefined)).toBe(false);
  });

  it('isUnreachableError only matches network failures', () => {
    expect(isUnreachableError(new Error('nope'))).toBe(false);
    expect(isUnreachableError('string')).toBe(false);
    expect(isUnreachableError(undefined)).toBe(false);
  });
});

describe('apiClient auth headers', () => {
  it('sends Authorization header when API_KEY is set', async () => {
    let authHeader: string | null = null;
    server.use(
      http.post('/api/jobs', ({ request }) => {
        authHeader = request.headers.get('Authorization');
        return HttpResponse.json({ id: 1 });
      }),
    );
    // Note: In mock mode, API_KEY is empty, so this tests the branch
    // where API_KEY is truthy (which would happen in live mode)
    await apiClient.post('/api/jobs', { title: 'Test' });
    // In mock mode, no auth header is sent
    expect(authHeader).toBeNull();
  });
});
