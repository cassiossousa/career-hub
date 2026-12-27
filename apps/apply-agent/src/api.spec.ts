import type {
  ApplyFillPlan,
  ApplyRun,
  FillReportPayload,
} from '../../almost-apply/src/api/types';
import { installFetchStub } from '../../almost-apply/src/testkit/fetchStub';
import { createAgentApi } from './api';

const credentials = { apiBaseUrl: 'http://api.test', apiKey: 'secret' };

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
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  submittedAt: null,
};
const plan: ApplyFillPlan = {
  run,
  applyUrl: 'https://vagas.solides.com.br/curriculo?vacancyId=1',
  slots: {},
};

const fetchStub = installFetchStub();

describe('createAgentApi', () => {
  it('lists runs with bearer auth', async () => {
    fetchStub.respond('/api/apply-runs', { runs: [], total: 0 });
    const api = createAgentApi(credentials);

    await api.listRuns();

    const [input, init] = fetchStub.mock.calls[0] ?? [];
    expect(input).toBe('http://api.test/api/apply-runs?limit=50');
    const headers = new Headers(init?.headers);
    expect(headers.get('Authorization')).toBe('Bearer secret');
  });

  it('claims a run via POST fill-claim', async () => {
    fetchStub.respond('/api/apply-runs/3/fill-claim', plan);
    const api = createAgentApi(credentials);

    const result = await api.claim(3);

    expect(result).toEqual(plan);
    const [input, init] = fetchStub.mock.calls[0] ?? [];
    expect(input).toBe('http://api.test/api/apply-runs/3/fill-claim');
    expect(init?.method).toBe('POST');
  });

  it('reports via POST fill-report with the payload body', async () => {
    fetchStub.respond('/api/apply-runs/3/fill-report', run);
    const api = createAgentApi(credentials);
    const report: FillReportPayload = {
      filled: [{ key: 'name', label: 'Name' }],
      missed: [],
      done: true,
      pageCount: 2,
    };

    await api.report(3, report);

    const [input, init] = fetchStub.mock.calls[0] ?? [];
    expect(input).toBe('http://api.test/api/apply-runs/3/fill-report');
    expect(init?.body).toBe(JSON.stringify(report));
  });

  it('surfaces API errors as ApiError', async () => {
    fetchStub.respond('/api/apply-runs/3/fill-claim', 'nope', 409);
    const api = createAgentApi(credentials);

    await expect(api.claim(3)).rejects.toMatchObject({ status: 409 });
  });
});
