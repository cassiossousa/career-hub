import type { ApplyFillPlan, ApplyRun } from 'almost-apply/src/api/types';
import type { AgentApi } from './api';
import {
  type AgentContext,
  type AgentPage,
  createFillRunner,
  type FillRunnerDeps,
  type LaunchContext,
  type LaunchOptions,
  toFillReportPayload,
} from './fillRunner';

const run: ApplyRun = {
  id: 9,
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
  applyUrl: 'https://vagas.solides.com.br/curriculo?vacancyId=9',
  slots: { name: 'Ada' },
};

interface FakePage extends AgentPage {
  exposed: Record<string, (...args: unknown[]) => unknown>;
  initScripts: { path: string }[];
  gotoCalls: { url: string; options?: { waitUntil?: string } }[];
  pageerror?: (error: Error) => void;
}

function makeFakePage(): FakePage {
  const page: FakePage = {
    exposed: {},
    initScripts: [],
    gotoCalls: [],
    exposeFunction(name, callback) {
      // Wrap the never-args bridge signature so specs can invoke it.
      page.exposed[name] = (...args: unknown[]) =>
        callback(...(args as never[]));
      return Promise.resolve();
    },
    addInitScript(options) {
      page.initScripts.push(options);
      return Promise.resolve();
    },
    goto(url, options) {
      page.gotoCalls.push({ url, ...(options ? { options } : {}) });
      return Promise.resolve(null);
    },
    on(_event, listener) {
      page.pageerror = listener;
      return page;
    },
  };
  return page;
}

function makeFakeContext(pages: FakePage[]): AgentContext & {
  closed: boolean;
} {
  const context = {
    closed: false,
    pages: () => pages,
    newPage: () => {
      const page = makeFakePage();
      pages.push(page);
      return Promise.resolve(page);
    },
    close: () => {
      context.closed = true;
      return Promise.resolve();
    },
  };
  return context;
}

function makeApi(overrides: Partial<AgentApi> = {}): AgentApi {
  return {
    listRuns: () => Promise.resolve({ runs: [], total: 0 }),
    getPlan: () => Promise.resolve(plan),
    claim: () => Promise.resolve(plan),
    report: () => Promise.resolve(plan.run),
    ...overrides,
  };
}

function makeLaunch(
  context: AgentContext,
  calls: { dir: string; options: LaunchOptions }[],
): LaunchContext {
  return (dir, options) => {
    calls.push({ dir, options });
    return Promise.resolve(context);
  };
}

function makeDeps(api: AgentApi, launchContext: LaunchContext): FillRunnerDeps {
  return {
    api,
    profileDir: '/tmp/aa-profile',
    bundlePath: '/tmp/agent-fill.iife.js',
    headless: true,
    fillTimeoutMs: 60_000,
    launchContext,
  };
}

/** Flushes the microtask queue so claim/launch/expose/goto all settle. */
async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

const doneReport = {
  filled: [{ key: 'name', label: 'Name' }],
  missed: [],
  done: true,
  pageCount: 1,
};

describe('toFillReportPayload', () => {
  it('accepts a well-formed report and drops undefined optionals', () => {
    const payload = {
      filled: [{ key: 'name', label: 'Name' }],
      missed: [{ key: 'x', label: 'X', reason: 'no match' }],
      done: true,
      blocker: undefined,
      pageCount: 3,
      currentUrl: 'https://x',
    };
    expect(toFillReportPayload(payload)).toEqual({
      filled: [{ key: 'name', label: 'Name' }],
      missed: [{ key: 'x', label: 'X', reason: 'no match' }],
      done: true,
      pageCount: 3,
      currentUrl: 'https://x',
    });
  });

  it('rejects malformed payloads', () => {
    expect(toFillReportPayload(null)).toBeNull();
    expect(toFillReportPayload('x')).toBeNull();
    expect(toFillReportPayload({ filled: [], missed: [] })).toBeNull();
    expect(
      toFillReportPayload({
        filled: [{ key: 1 }],
        missed: [],
        done: true,
        pageCount: 1,
      }),
    ).toBeNull();
    expect(
      toFillReportPayload({
        filled: [],
        missed: [],
        done: 'yes',
        pageCount: 1,
      }),
    ).toBeNull();
  });

  it('rejects payload-shaped values that are not plain records', () => {
    const shaped = { filled: [], missed: [], done: true, pageCount: 1 };
    // A function or array carrying payload props must not pass isRecord.
    expect(toFillReportPayload(Object.assign(() => {}, shaped))).toBeNull();
    expect(toFillReportPayload(Object.assign([], shaped))).toBeNull();
  });

  it('rejects reports with wrongly typed fields at any depth', () => {
    const base = { filled: [], missed: [], done: true, pageCount: 1 };
    const cases: unknown[] = [
      { ...base, filled: 'nope' },
      { ...base, missed: {} },
      { ...base, filled: [null] },
      { ...base, filled: [{ key: 'k' }] },
      { ...base, filled: [{ label: 'L' }] },
      { ...base, filled: [{ key: 'k', label: 'L', reason: 5 }] },
      { ...base, missed: [{ key: 'k' }] },
      { ...base, done: 1 },
      { ...base, pageCount: '1' },
      { filled: [], missed: [], pageCount: 1 },
      { filled: [], missed: [], done: true },
      { ...base, blocker: 5 },
      { ...base, currentUrl: 5 },
    ];
    for (const payload of cases) {
      expect(toFillReportPayload(payload)).toBeNull();
    }
  });
});

describe('createFillRunner lifecycle', () => {
  it('claims, launches chrome, bridges, injects the bundle, and opens the apply URL', async () => {
    const page = makeFakePage();
    const context = makeFakeContext([page]);
    const launchCalls: { dir: string; options: LaunchOptions }[] = [];
    const reports: unknown[] = [];
    const api = makeApi({
      report: (_runId, payload) => {
        reports.push(payload);
        return Promise.resolve(plan.run);
      },
    });
    const runner = createFillRunner(
      makeDeps(api, makeLaunch(context, launchCalls)),
    );

    const started = runner.start(9);
    await settle();

    expect(launchCalls).toEqual([
      {
        dir: '/tmp/aa-profile',
        options: { channel: 'chrome', headless: true },
      },
    ]);
    expect(page.initScripts).toEqual([{ path: '/tmp/agent-fill.iife.js' }]);
    expect(page.gotoCalls).toEqual([
      { url: plan.applyUrl, options: { waitUntil: 'domcontentloaded' } },
    ]);

    // The bridge returns the claimed active fill to the page.
    const getActive = page.exposed['aaGetActiveFill'];
    expect(getActive).toBeDefined();
    expect(await getActive?.()).toMatchObject({
      runId: 9,
      plan,
      startedAt: runner.getState().startedAt,
    });

    // A terminal report resolves start() and forwards to the API.
    await page.exposed['aaReport']?.(9, doneReport);
    await started;

    expect(reports).toEqual([doneReport]);
    expect(runner.getState().status).toBe('done');
    expect(runner.getState().lastReport).toEqual(doneReport);
    expect(runner.getState().finishedAt).not.toBeNull();
  });

  it('marks blocker reports as blocked and terminal', async () => {
    const page = makeFakePage();
    const context = makeFakeContext([page]);
    const reports: { runId: number; payload: unknown }[] = [];
    const api = makeApi({
      report: (runId, payload) => {
        reports.push({ runId, payload });
        return Promise.resolve(plan.run);
      },
    });
    const runner = createFillRunner(makeDeps(api, makeLaunch(context, [])));

    const started = runner.start(9);
    await settle();

    const blockerReport = {
      filled: [],
      missed: [],
      done: false,
      blocker: 'submit boundary not found',
      pageCount: 0,
    };
    await page.exposed['aaReport']?.(9, blockerReport);
    await started;

    expect(reports).toEqual([{ runId: 9, payload: blockerReport }]);
    expect(runner.getState().status).toBe('blocked');
    expect(runner.getState().error).toBeNull();
  });

  it('keeps non-terminal reports flowing without finishing', async () => {
    const page = makeFakePage();
    const context = makeFakeContext([page]);
    const reports: unknown[] = [];
    const api = makeApi({
      report: (_runId, payload) => {
        reports.push(payload);
        return Promise.resolve(plan.run);
      },
    });
    const runner = createFillRunner(makeDeps(api, makeLaunch(context, [])));

    const started = runner.start(9);
    await settle();

    const progress = {
      filled: [{ key: 'a', label: 'A' }],
      missed: [],
      done: false,
      pageCount: 1,
    };
    await page.exposed['aaReport']?.(9, progress);
    await settle();

    expect(reports).toEqual([progress]);
    expect(runner.getState().status).toBe('filling');

    await page.exposed['aaReport']?.(9, { ...progress, done: true });
    await started;
    expect(runner.getState().status).toBe('done');
  });
});

describe('createFillRunner bridge edge cases', () => {
  it('ignores malformed bridge reports without forwarding them', async () => {
    const page = makeFakePage();
    const context = makeFakeContext([page]);
    const reports: unknown[] = [];
    const api = makeApi({
      report: (_runId, payload) => {
        reports.push(payload);
        return Promise.resolve(plan.run);
      },
    });
    const runner = createFillRunner(makeDeps(api, makeLaunch(context, [])));

    const started = runner.start(9);
    await settle();

    await page.exposed['aaReport']?.(9, { bogus: true });
    await settle();

    expect(reports).toEqual([]);
    expect(runner.getState().lastReport).toBeNull();
    expect(runner.getState().status).toBe('filling');

    await page.exposed['aaReport']?.(9, doneReport);
    await started;
    expect(runner.getState().status).toBe('done');
  });

  it('records page errors on the state', async () => {
    const page = makeFakePage();
    const context = makeFakeContext([page]);
    const runner = createFillRunner(
      makeDeps(makeApi(), makeLaunch(context, [])),
    );

    const started = runner.start(9);
    await settle();

    page.pageerror?.(new Error('boom'));
    expect(runner.getState().lastPageError).toBe('boom');

    await page.exposed['aaReport']?.(9, doneReport);
    await started;
  });

  it('notifies subscribers on state changes until unsubscribed', async () => {
    const page = makeFakePage();
    const context = makeFakeContext([page]);
    const runner = createFillRunner(
      makeDeps(makeApi(), makeLaunch(context, [])),
    );

    const seen: string[] = [];
    const unsubscribe = runner.subscribe((state) => {
      seen.push(state.status);
    });

    const started = runner.start(9);
    await settle();
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.at(-1)).toBe('filling');

    unsubscribe();
    const notified = seen.length;
    await page.exposed['aaReport']?.(9, doneReport);
    await started;
    expect(runner.getState().status).toBe('done');
    expect(seen).toHaveLength(notified);
  });
});

describe('createFillRunner guards', () => {
  it('marks claim failures as error without launching a browser', async () => {
    const launchCalls: { dir: string; options: LaunchOptions }[] = [];
    const api = makeApi({
      claim: () => Promise.reject(new Error('run is not claimable')),
    });
    const runner = createFillRunner(
      makeDeps(api, makeLaunch(makeFakeContext([]), launchCalls)),
    );

    await runner.start(9);

    expect(launchCalls).toEqual([]);
    expect(runner.getState().status).toBe('error');
    expect(runner.getState().error).toBe('run is not claimable');
  });

  it('rejects a second start while a fill is active', async () => {
    const page = makeFakePage();
    const context = makeFakeContext([page]);
    const runner = createFillRunner(
      makeDeps(makeApi(), makeLaunch(context, [])),
    );

    const first = runner.start(9);
    await settle();
    await expect(runner.start(10)).rejects.toThrow(/already/);

    await page.exposed['aaReport']?.(9, doneReport);
    await first;
  });

  it('close warns but resolves when the browser context is already gone', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const page = makeFakePage();
    const context = makeFakeContext([page]);
    context.close = () => Promise.reject(new Error('browser already closed'));
    const runner = createFillRunner(
      makeDeps(makeApi(), makeLaunch(context, [])),
    );

    const started = runner.start(9);
    await settle();
    await expect(runner.close()).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(
      'fillRunner: context close failed (may already be closed):',
      expect.any(Error),
    );

    await page.exposed['aaReport']?.(9, doneReport);
    await started;
    warn.mockRestore();
  });

  it('times out when no terminal report arrives', async () => {
    jest.useFakeTimers();
    try {
      const page = makeFakePage();
      const context = makeFakeContext([page]);
      const runner = createFillRunner({
        ...makeDeps(makeApi(), makeLaunch(context, [])),
        fillTimeoutMs: 1000,
      });

      const started = runner.start(9);
      await jest.advanceTimersByTimeAsync(0);
      await jest.advanceTimersByTimeAsync(1000);
      await started;

      expect(runner.getState().status).toBe('timeout');
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('createFillRunner restarts', () => {
  it('allows a new run after a fill completes', async () => {
    const page = makeFakePage();
    const context = makeFakeContext([page]);
    const runner = createFillRunner(
      makeDeps(makeApi(), makeLaunch(context, [])),
    );

    const first = runner.start(9);
    await settle();
    await page.exposed['aaReport']?.(9, doneReport);
    await first;
    expect(runner.getState().status).toBe('done');

    const second = runner.start(10);
    await settle();
    expect(runner.getState().runId).toBe(10);
    expect(runner.getState().status).toBe('filling');

    await page.exposed['aaReport']?.(10, doneReport);
    await second;
    expect(runner.getState().status).toBe('done');
  });

  it('allows a new run after a blocked fill', async () => {
    const page = makeFakePage();
    const context = makeFakeContext([page]);
    const runner = createFillRunner(
      makeDeps(makeApi(), makeLaunch(context, [])),
    );

    const first = runner.start(9);
    await settle();
    await page.exposed['aaReport']?.(9, {
      filled: [],
      missed: [],
      done: false,
      blocker: 'captcha',
      pageCount: 0,
    });
    await first;
    expect(runner.getState().status).toBe('blocked');

    const second = runner.start(10);
    await settle();
    expect(runner.getState().status).toBe('filling');

    await page.exposed['aaReport']?.(10, doneReport);
    await second;
  });

  it('allows a retry after a claim failure', async () => {
    const page = makeFakePage();
    const context = makeFakeContext([page]);
    let failClaim = true;
    const api = makeApi({
      claim: () =>
        failClaim
          ? Promise.reject(new Error('run is not claimable'))
          : Promise.resolve(plan),
    });
    const runner = createFillRunner(makeDeps(api, makeLaunch(context, [])));

    await runner.start(9);
    expect(runner.getState().status).toBe('error');

    failClaim = false;
    const second = runner.start(10);
    await settle();
    expect(runner.getState().status).toBe('filling');

    await page.exposed['aaReport']?.(10, doneReport);
    await second;
  });

  it('allows a new run after a timeout', async () => {
    jest.useFakeTimers();
    try {
      const page = makeFakePage();
      const context = makeFakeContext([page]);
      const runner = createFillRunner({
        ...makeDeps(makeApi(), makeLaunch(context, [])),
        fillTimeoutMs: 1000,
      });

      const first = runner.start(9);
      await jest.advanceTimersByTimeAsync(0);
      await jest.advanceTimersByTimeAsync(1000);
      await first;
      expect(runner.getState().status).toBe('timeout');

      const second = runner.start(10);
      await jest.advanceTimersByTimeAsync(0);
      await jest.advanceTimersByTimeAsync(0);
      await page.exposed['aaReport']?.(10, doneReport);
      await jest.advanceTimersByTimeAsync(0);
      await jest.advanceTimersByTimeAsync(1000);
      await second;
      expect(runner.getState().status).toBe('done');
    } finally {
      jest.useRealTimers();
    }
  });
});
