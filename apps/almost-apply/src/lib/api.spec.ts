import type { ApplyFillPlan, ApplyRun, FillReportPayload } from './types';

const mockStorage = new Map<string, unknown>();

// Function declaration (hoisted) so the jest.mock factory can call it during
// module evaluation; mockStorage is only dereferenced lazily inside the
// returned jest.fn closures.
function mockStorageArea(extra: Record<string, unknown> = {}) {
  return {
    get: jest.fn((key: string) =>
      Promise.resolve({ [key]: mockStorage.get(key) }),
    ),
    set: jest.fn((items: Record<string, unknown>) => {
      for (const [k, v] of Object.entries(items)) mockStorage.set(k, v);
      return Promise.resolve();
    }),
    ...extra,
  };
}

jest.mock('wxt/browser', () => ({
  browser: {
    storage: {
      local: mockStorageArea(),
      session: mockStorageArea({
        remove: jest.fn((key: string) => {
          mockStorage.delete(key);
          return Promise.resolve();
        }),
      }),
    },
  },
}));

import {
  ApiError,
  claimFill,
  clearActiveFill,
  DEFAULT_API_BASE_URL,
  getActiveFill,
  getFillPlan,
  getSettings,
  listApplyRuns,
  reportFill,
  reviewRun,
  saveSettings,
  setActiveFill,
  testConnection,
} from './api';

const SETTINGS_KEY = 'almostApply.settings';
const ACTIVE_FILL_KEY = 'almostApply.activeFill';
const FIXED_TIMESTAMP = '2026-01-01T00:00:00.000Z';
const API_BASE = 'https://api.example.com';

const settings = { apiBaseUrl: `${API_BASE}/`, apiKey: 'sekret' };

const run: ApplyRun = {
  id: 3,
  applicationId: 1,
  jobId: 2,
  status: 'awaiting_fill',
  provider: 'solides',
  attempt: 1,
  formFields: [],
  proposedAnswers: {},
  result: null,
  artifacts: {},
  error: null,
  createdAt: FIXED_TIMESTAMP,
  updatedAt: FIXED_TIMESTAMP,
  submittedAt: null,
};

const plan: ApplyFillPlan = {
  run,
  applyUrl: 'https://solides.example.com/curriculo?vacancyId=1',
  slots: { email: 'a@b.c' },
};

const fill = { runId: 3, plan, startedAt: FIXED_TIMESTAMP };

const report: FillReportPayload = {
  filled: [{ key: 'email', label: 'E-mail' }],
  missed: [],
  done: true,
  pageCount: 1,
};

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Error',
    json: () => Promise.resolve(body),
  } as Response;
}

let fetchMock: jest.SpiedFunction<typeof fetch>;

beforeEach(() => {
  mockStorage.clear();
  fetchMock = jest.spyOn(globalThis, 'fetch').mockReset();
});

describe('settings storage', () => {
  it('returns defaults when nothing is stored', async () => {
    await expect(getSettings()).resolves.toEqual({
      apiBaseUrl: DEFAULT_API_BASE_URL,
      apiKey: '',
    });
  });

  it('round-trips saved settings', async () => {
    await saveSettings(settings);
    await expect(getSettings()).resolves.toEqual(settings);
    expect(mockStorage.get(SETTINGS_KEY)).toEqual(settings);
  });
});

describe('active fill storage', () => {
  it('is null when unset and round-trips when set', async () => {
    await expect(getActiveFill()).resolves.toBeNull();
    await setActiveFill(fill);
    await expect(getActiveFill()).resolves.toEqual(fill);
    expect(mockStorage.get(ACTIVE_FILL_KEY)).toEqual(fill);
  });

  it('clearActiveFill removes the stored fill', async () => {
    await setActiveFill(fill);
    await clearActiveFill();
    await expect(getActiveFill()).resolves.toBeNull();
  });
});

describe('apiFetch - list endpoints', () => {
  it('normalizes trailing slashes, sends auth+json headers, parses JSON', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ runs: [], total: 0 }));

    await listApplyRuns(settings);

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('https://api.example.com/api/apply-runs?limit=50');
    const headers = new Headers(init?.headers);
    expect(headers.get('Authorization')).toBe('Bearer sekret');
    expect(headers.get('Content-Type')).toBe('application/json');
  });

  it('appends status filter when provided', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ runs: [], total: 0 }));
    await listApplyRuns(settings, 'awaiting_fill');
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://api.example.com/api/apply-runs?status=awaiting_fill&limit=50',
    );
  });

  it('throws ApiError with status on non-OK responses', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: {} }, 401));
    await expect(getFillPlan(settings, 9)).rejects.toBeInstanceOf(ApiError);
    await expect(getFillPlan(settings, 9)).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
    });
  });
});

describe('apiFetch - run actions', () => {
  it('claimFill POSTs without a body', async () => {
    fetchMock.mockResolvedValue(jsonResponse(plan));
    await claimFill(settings, 4);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('https://api.example.com/api/apply-runs/4/fill-claim');
    expect(init?.method).toBe('POST');
    expect(init?.body).toBeUndefined();
  });

  it('reportFill POSTs the report as JSON', async () => {
    fetchMock.mockResolvedValue(jsonResponse(run));
    await reportFill(settings, 4, report);
    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.body).toBe(JSON.stringify(report));
  });

  it('reviewRun PATCHes the action', async () => {
    fetchMock.mockResolvedValue(jsonResponse(run));
    await reviewRun(settings, 4, 'mark_submitted');
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('https://api.example.com/api/apply-runs/4');
    expect(init?.method).toBe('PATCH');
    expect(init?.body).toBe(JSON.stringify({ action: 'mark_submitted' }));
  });

  it('testConnection hits apply-runs with limit=5', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ runs: [], total: 0 }));
    await testConnection(settings);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      'https://api.example.com/api/apply-runs?limit=5',
    );
  });
});
