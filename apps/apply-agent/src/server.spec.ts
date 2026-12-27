import type { Server } from 'node:http';
import type { ApplyRun } from '../../almost-apply/src/api/types';
import type { AgentApi } from './api';
import type { FillRunner, FillRunState } from './fillRunner';
import { serverPort, startServer } from './server';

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

const idleState: FillRunState = {
  runId: null,
  status: 'idle',
  applyUrl: null,
  startedAt: null,
  finishedAt: null,
  lastReport: null,
  lastPageError: null,
  error: null,
};

function makeApi(overrides: Partial<AgentApi> = {}): AgentApi {
  return {
    listRuns: () => Promise.resolve({ runs: [run], total: 1 }),
    getPlan: () =>
      Promise.resolve({
        run,
        applyUrl: 'https://vagas.solides.com.br/curriculo?vacancyId=1',
        slots: {},
      }),
    claim: () => Promise.resolve({ run, applyUrl: 'https://x', slots: {} }),
    report: () => Promise.resolve(run),
    ...overrides,
  };
}

function makeRunner(state: FillRunState = idleState): FillRunner & {
  started: number[];
  state: FillRunState;
} {
  const runner = {
    started: [] as number[],
    state,
    start: (runId: number) => {
      runner.started.push(runId);
      return Promise.resolve();
    },
    getState: () => runner.state,
    subscribe: () => () => {},
    close: () => Promise.resolve(),
  };
  return runner;
}

async function withServer(
  deps: { api?: AgentApi; runner?: FillRunner },
  fn: (base: string) => Promise<void>,
): Promise<void> {
  const server: Server = startServer({
    api: deps.api ?? makeApi(),
    runner: deps.runner ?? makeRunner(),
    port: 0,
  });
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    await fn(`http://127.0.0.1:${serverPort(server)}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

describe('apply-agent server', () => {
  it('serves the run list at /', async () => {
    await withServer({}, async (base) => {
      const res = await fetch(`${base}/`);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/html');
      const html = await res.text();
      expect(html).toContain('apply-agent');
      expect(html).toContain('solides');
      expect(html).toContain('/runs/3');
    });
  });

  it('serves a run detail page with a start button', async () => {
    await withServer({}, async (base) => {
      const res = await fetch(`${base}/runs/3`);
      expect(res.status).toBe(200);
      const html = await res.text();
      expect(html).toContain('Run 3');
      expect(html).toContain('curriculo?vacancyId=1');
      expect(html).toContain('startFill(3)');
    });
  });

  it('starts a fill via POST /runs/:id/start and returns 202', async () => {
    const runner = makeRunner();
    await withServer({ runner }, async (base) => {
      const res = await fetch(`${base}/runs/3/start`, { method: 'POST' });
      expect(res.status).toBe(202);
      expect(runner.started).toEqual([3]);
    });
  });

  it('returns 409 while a fill is active', async () => {
    const runner = makeRunner({ ...idleState, status: 'filling' });
    await withServer({ runner }, async (base) => {
      const res = await fetch(`${base}/runs/3/start`, { method: 'POST' });
      expect(res.status).toBe(409);
      expect(runner.started).toEqual([]);
    });
  });

  it('exposes runner state at /status', async () => {
    const runner = makeRunner({
      ...idleState,
      status: 'done',
      runId: 3,
      finishedAt: '2026-01-01T00:01:00Z',
    });
    await withServer({ runner }, async (base) => {
      const res = await fetch(`${base}/status`);
      expect(res.status).toBe(200);
      await expect(res.json()).resolves.toMatchObject({
        status: 'done',
        runId: 3,
      });
    });
  });

  it('404s unknown routes', async () => {
    await withServer({}, async (base) => {
      const res = await fetch(`${base}/nope`);
      expect(res.status).toBe(404);
    });
  });
});
