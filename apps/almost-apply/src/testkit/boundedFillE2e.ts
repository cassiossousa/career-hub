/**
 * Shared harness for board e2e specs that drive runBoundedFill - the real
 * content-script orchestration (site resolution -> boundary verify ->
 * driver dispatch -> aa:report) - in jsdom. Each spec file keeps its own
 * jest.mock('wxt/browser') factory (hoisted per-module) wired to a
 * createBoundedFillHarness() instance; everything else lives here.
 */
import type { ActiveFill } from '../api/activeFill';
import { runBoundedFill } from '../boards/runBoundedFill';
import { mockBrowserState } from './browser.mock';
import { installCssEscape, mockVisibleRects } from './specHelpers';

export interface SentReport {
  done?: boolean;
  pageCount?: number;
  blocker?: string;
  filled?: Array<{ key: string; label: string }>;
  missed?: Array<{ key: string; label: string; reason?: string }>;
}

export interface ReportMessage {
  type: string;
  runId: number;
  report: SentReport;
}

export interface BrowserMock {
  browser: {
    runtime: {
      sendMessage: jest.MockedFunction<
        (message: ReportMessage) => Promise<void>
      >;
    };
  };
}

/** Extracts the report payloads from a sendMessage mock's call list. */
export function driverReports(
  sendMessage: BrowserMock['browser']['runtime']['sendMessage'],
): SentReport[] {
  return sendMessage.mock.calls.map(([message]) => message.report);
}

export interface SentMessage {
  type: string;
  report?: SentReport;
}

export interface BoundedFillHarness {
  readonly messages: SentMessage[];
  readonly storage: Map<string, unknown>;
  activeFill: ActiveFill | null;
  reports(): SentReport[];
  reset(): void;
}

export function createBoundedFillHarness(): BoundedFillHarness {
  const messages: SentMessage[] = [];
  const storage = new Map<string, unknown>();
  const harness: BoundedFillHarness = {
    messages,
    storage,
    activeFill: null,
    reports: () =>
      messages
        .filter((m) => m.type === 'aa:report')
        .map((m) => m.report as SentReport),
    reset: () => {
      messages.length = 0;
      storage.clear();
      harness.activeFill = null;
      document.body.innerHTML = '';
    },
  };
  return harness;
}

/** beforeAll/beforeEach/afterEach shared by every runBoundedFill e2e spec.
 * Also binds the harness to the shared wxt/browser mock factory. */
export function installBoundedFillLifecycle(harness: BoundedFillHarness): void {
  mockBrowserState.harness = harness;
  beforeAll(installCssEscape);
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockVisibleRects();
    harness.reset();
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });
}

/** Runs runBoundedFill under fake timers and returns the aa:report list. */
export async function driveBoundedFill(
  harness: BoundedFillHarness,
): Promise<SentReport[]> {
  const run = runBoundedFill();
  await jest.advanceTimersByTimeAsync(5_000);
  await run;
  return harness.reports();
}

/** Asserts the content script stays completely inert on a non-apply URL. */
export async function expectBoundedFillInert(
  harness: BoundedFillHarness,
  path: string,
  fill: ActiveFill,
): Promise<void> {
  window.history.pushState({}, '', path);
  harness.activeFill = fill;
  await runBoundedFill();
  expect(harness.messages).toEqual([]);
}
