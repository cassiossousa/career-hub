/**
 * Fill orchestration: claim the run, launch real Chrome with the
 * persistent profile, expose the window.aa* bridges the agent fill
 * bundle calls, inject the bundle, and open the apply URL. The engine
 * reports through aaReport; the first done/blocker report is terminal.
 * The agent never clicks anything itself - submit stays human.
 */

import type {
  ApplyFillPlan,
  FillFieldReport,
  FillReportPayload,
} from 'almost-apply/src/api/types';
import { chromium } from 'playwright-core';
import type { AgentApi } from './api';

type FillStatus =
  'idle' | 'claiming' | 'filling' | 'done' | 'blocked' | 'error' | 'timeout';

export interface FillRunState {
  runId: number | null;
  status: FillStatus;
  applyUrl: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  lastReport: FillReportPayload | null;
  lastPageError: string | null;
  error: string | null;
}

// Minimal structural seams over playwright-core so specs can inject
// fakes without casts; the real BrowserContext/Page satisfy these.
/** @public - injectable test seam; only specs name these types. */
export interface AgentPage {
  exposeFunction(
    name: string,
    callback: (...args: never[]) => unknown,
  ): Promise<unknown>;
  addInitScript(options: { path: string }): Promise<unknown>;
  goto(url: string, options?: { waitUntil?: string }): Promise<unknown>;
  on(event: 'pageerror', listener: (error: Error) => void): unknown;
}

/** @public - injectable test seam; only specs name this type. */
export interface AgentContext {
  pages(): AgentPage[];
  newPage(): Promise<AgentPage>;
  close(): Promise<void>;
}

/** @public - injectable test seam; only specs name this type. */
export interface LaunchOptions {
  channel?: string;
  headless?: boolean;
}

/** @public - injectable test seam; only specs name this type. */
export type LaunchContext = (
  userDataDir: string,
  options: LaunchOptions,
) => Promise<AgentContext>;

export interface FillRunnerDeps {
  api: AgentApi;
  profileDir: string;
  bundlePath: string;
  headless: boolean;
  fillTimeoutMs: number;
  launchContext?: LaunchContext;
}

export interface FillRunner {
  /** Resolves when the fill reaches a terminal state or the timeout. */
  start(runId: number): Promise<void>;
  getState(): FillRunState;
  subscribe(listener: (state: FillRunState) => void): () => void;
  close(): Promise<void>;
}

interface AgentActiveFill {
  runId: number;
  plan: ApplyFillPlan;
  startedAt: string;
}

function idleState(): FillRunState {
  return {
    runId: null,
    status: 'idle',
    applyUrl: null,
    startedAt: null,
    finishedAt: null,
    lastReport: null,
    lastPageError: null,
    error: null,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFillFieldReport(value: unknown): value is FillFieldReport {
  if (!isRecord(value)) return false;
  if (typeof value.key !== 'string' || typeof value.label !== 'string') {
    return false;
  }
  return value.reason === undefined || typeof value.reason === 'string';
}

function isFillReportList(value: unknown): value is FillFieldReport[] {
  return Array.isArray(value) && value.every(isFillFieldReport);
}

function isOptionalString(value: unknown): boolean {
  return value === undefined || typeof value === 'string';
}

function hasListShape(value: Record<string, unknown>): boolean {
  if (!isFillReportList(value.filled)) return false;
  return isFillReportList(value.missed);
}

function hasScalarShape(value: Record<string, unknown>): boolean {
  if (typeof value.done !== 'boolean') return false;
  if (typeof value.pageCount !== 'number') return false;
  return isOptionalString(value.blocker) && isOptionalString(value.currentUrl);
}

function isFillReportPayload(value: unknown): value is FillReportPayload {
  return isRecord(value) && hasListShape(value) && hasScalarShape(value);
}

/**
 * Narrows the aa:report payload crossing the page boundary.
 * @public - unit-tested payload guard; exported for its spec.
 */
export function toFillReportPayload(value: unknown): FillReportPayload | null {
  return isFillReportPayload(value) ? value : null;
}

function isTerminal(status: FillStatus): boolean {
  return (
    status === 'done' ||
    status === 'blocked' ||
    status === 'error' ||
    status === 'timeout'
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

const pendingResolve: (status: FillStatus) => void = () => {};

function nowIso(): string {
  return new Date().toISOString();
}

/** Wires the window.aa* bridges and resolves on the first terminal report. */
async function installBridges(
  page: AgentPage,
  active: AgentActiveFill,
  deps: FillRunnerDeps,
  setState: (patch: Partial<FillRunState>) => void,
): Promise<{ terminal: Promise<FillStatus> }> {
  let resolveTerminal: (status: FillStatus) => void = pendingResolve;
  const terminal = new Promise<FillStatus>((resolve) => {
    resolveTerminal = resolve;
  });

  await page.exposeFunction('aaGetActiveFill', () => active);
  await page.exposeFunction(
    'aaReport',
    async (reportRunId: number, rawReport: unknown) => {
      const payload = toFillReportPayload(rawReport);
      if (!payload) return;
      setState({ lastReport: payload });
      await deps.api.report(reportRunId, payload);
      if (payload.done || payload.blocker !== undefined) {
        const status: FillStatus = payload.blocker ? 'blocked' : 'done';
        setState({ status, finishedAt: nowIso() });
        resolveTerminal(status);
      }
    },
  );
  // Wrapped so this async boundary does not adopt the terminal promise
  // and block until the first report arrives.
  return { terminal };
}

async function waitForTerminal(
  terminal: Promise<FillStatus>,
  timeoutMs: number,
  setState: (patch: Partial<FillRunState>) => void,
): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => {
      resolve('timeout');
    }, timeoutMs);
    timer.unref();
  });
  try {
    const outcome = await Promise.race([terminal, timeout]);
    if (outcome === 'timeout') {
      setState({ status: 'timeout', finishedAt: nowIso() });
    }
  } finally {
    if (timer) clearTimeout(timer);
  }
}

class FillSession implements FillRunner {
  private state = idleState();
  private context: AgentContext | null = null;
  private readonly listeners = new Set<(next: FillRunState) => void>();

  constructor(
    private readonly deps: FillRunnerDeps,
    private readonly launch: LaunchContext,
  ) {}

  private setState(patch: Partial<FillRunState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener(this.state);
  }

  private async claimAndOpen(
    runId: number,
  ): Promise<{ terminal: Promise<FillStatus> }> {
    const { deps } = this;
    const plan = await deps.api.claim(runId);
    this.setState({ status: 'filling', applyUrl: plan.applyUrl });

    this.context = await this.launch(deps.profileDir, {
      channel: 'chrome',
      headless: deps.headless,
    });
    const page = this.context.pages()[0] ?? (await this.context.newPage());
    const active: AgentActiveFill = {
      runId,
      plan,
      startedAt: this.state.startedAt ?? nowIso(),
    };
    const { terminal } = await installBridges(page, active, deps, (patch) => {
      this.setState(patch);
    });
    await page.addInitScript({ path: deps.bundlePath });
    page.on('pageerror', (error) => {
      this.setState({ lastPageError: error.message });
    });
    await page.goto(plan.applyUrl, { waitUntil: 'domcontentloaded' });
    return { terminal };
  }

  async start(runId: number): Promise<void> {
    if (this.state.status !== 'idle' && !isTerminal(this.state.status)) {
      throw new Error(`a fill is already ${this.state.status}`);
    }
    this.setState({
      ...idleState(),
      runId,
      status: 'claiming',
      startedAt: nowIso(),
    });
    try {
      const { terminal } = await this.claimAndOpen(runId);
      await waitForTerminal(terminal, this.deps.fillTimeoutMs, (patch) => {
        this.setState(patch);
      });
    } catch (error) {
      this.setState({
        status: 'error',
        error: errorMessage(error),
        finishedAt: nowIso(),
      });
    }
  }

  getState(): FillRunState {
    return this.state;
  }

  subscribe(listener: (state: FillRunState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  async close(): Promise<void> {
    // The browser may already be closed by the user - closing is best-effort.
    await this.context?.close().catch((error: unknown) => {
      console.warn(
        'fillRunner: context close failed (may already be closed):',
        error,
      );
    });
    this.context = null;
  }
}

export function createFillRunner(deps: FillRunnerDeps): FillRunner {
  const launch: LaunchContext =
    deps.launchContext ??
    ((dir, options) => chromium.launchPersistentContext(dir, options));
  return new FillSession(deps, launch);
}
