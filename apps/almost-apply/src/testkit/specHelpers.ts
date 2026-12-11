/** Shared jsdom setup for the fill-engine specs. */

import { act, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { ActiveFill } from '../api/activeFill';
import type { ApplyRun } from '../api/types';
import {
  type FillGrant,
  issueFillPermit,
  normalizeSpec,
} from '../boards/boundary';
import {
  SITE_REGISTRY,
  type SiteEntry,
  type SubmitBoundarySpec,
} from '../boards/siteRegistry';
import { mockBrowserState } from './browserMock';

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

export type FormField = ApplyRun['formFields'][number];
export type ProposedAnswer = ApplyRun['proposedAnswers'][string];

export function makeFormField(overrides: Partial<FormField> = {}): FormField {
  return {
    key: 'field',
    label: 'Field',
    kind: 'text',
    required: false,
    options: [],
    section: null,
    ...overrides,
  };
}

const FIXED_TIMESTAMP = '2026-01-01T00:00:00.000Z';

export function makeApplyRun(overrides: Partial<ApplyRun> = {}): ApplyRun {
  return {
    id: 1,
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
    ...overrides,
  };
}

export function makeActiveFill(opts: {
  runId: number;
  provider: string;
  applyUrl: string;
  slots?: Record<string, string>;
  formFields?: FormField[];
  proposedAnswers?: Record<string, ProposedAnswer>;
}): ActiveFill {
  return {
    runId: opts.runId,
    startedAt: FIXED_TIMESTAMP,
    plan: {
      applyUrl: opts.applyUrl,
      slots: opts.slots ?? {},
      run: {
        id: opts.runId,
        applicationId: 1,
        jobId: 2,
        status: 'awaiting_fill',
        provider: opts.provider,
        attempt: 1,
        formFields: opts.formFields ?? [],
        proposedAnswers: opts.proposedAnswers ?? {},
        result: null,
        artifacts: {},
        error: null,
        createdAt: FIXED_TIMESTAMP,
        updatedAt: FIXED_TIMESTAMP,
        submittedAt: null,
      },
    },
  };
}

export function siteEntryFor(siteId: string): SiteEntry {
  const entry = SITE_REGISTRY.find((e) => e.siteId === siteId);
  if (!entry) throw new Error(`siteEntryFor: unknown site ${siteId}`);
  return entry;
}

/** The site's compiled default spec, normalized; throws when undefined. */
export function defaultSpecFor(siteId: string): SubmitBoundarySpec {
  const spec = normalizeSpec(siteEntryFor(siteId).defaultSpec);
  if (!spec) throw new Error(`defaultSpecFor: no spec for ${siteId}`);
  return spec;
}

/** A live fill grant for specs that exercise the fill layer directly. */
export function testGrant(
  spec: SubmitBoundarySpec = { labelPattern: 'aa-spec-boundary-none' },
): FillGrant {
  return { permit: issueFillPermit('spec'), spec };
}

export function driverReports(
  sendMessage: BrowserMock['browser']['runtime']['sendMessage'],
): SentReport[] {
  return sendMessage.mock.calls.map(([message]) => message.report);
}

/** Per-test DOM reset shared by driver specs (fake timers included). */
export function resetDriverSpecDom(path: string): void {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockVisibleRects();
  document.body.innerHTML = '';
  window.history.pushState({}, '', path);
}

export function restoreDriverSpecDom(): void {
  jest.useRealTimers();
  jest.restoreAllMocks();
  window.history.pushState({}, '', '/');
}

/** jsdom lifecycle shared by the DOM lib specs: CSS.escape shim, visible
 * rects, clean body per test, spy restore after. */
export function installDomSpecLifecycle(): void {
  beforeAll(installCssEscape);
  beforeEach(() => {
    mockVisibleRects();
    document.body.innerHTML = '';
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });
}

/** Per-test reset for the wxt/browser fake's UI mode: clears the storage
 * Maps, the sendMessage handler, and the permissions result without
 * requiring the bounded-fill harness. */
export function installUiSpecBrowserLifecycle(): void {
  beforeEach(() => {
    mockBrowserState.ui.local.clear();
    mockBrowserState.ui.session.clear();
    mockBrowserState.ui.sendMessageHandler = null;
    mockBrowserState.ui.permissionsResult = true;
    jest.clearAllMocks();
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });
}

/** jsdom does not implement CSS.escape; test ids are escape-safe. */
export function installCssEscape(): void {
  if (typeof CSS === 'undefined') {
    Object.defineProperty(globalThis, 'CSS', {
      value: { escape: (value: string) => value },
      configurable: true,
    });
  }
}

/** jsdom reports zero-size rects; the engine's visibility gate needs
 * non-zero dimensions to treat elements as rendered. */
export function mockVisibleRects(): void {
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: 10,
    bottom: 10,
    width: 10,
    height: 10,
    toJSON: () => ({}),
  });
}

export interface Rendered {
  container: HTMLElement;
  unmount: () => void;
}

/** Minimal react-dom render for component specs (no testing-library dep). */
export function renderIntoDom(element: ReactElement): Rendered {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(element);
  });
  return {
    container,
    unmount: () => {
      act(() => {
        root.unmount();
      });
      container.remove();
    },
  };
}

/** Render a component and flush the mount-effect microtask tick. */
export async function renderAndFlush(element: ReactElement): Promise<Rendered> {
  const rendered = renderIntoDom(element);
  await act(async () => {
    await Promise.resolve();
  });
  return rendered;
}

export const buttonByText = (c: HTMLElement, t: string) =>
  [...c.querySelectorAll('button')].find((b) => b.textContent === t);
export function setNativeInputValue(input: Element, value: string): void {
  const set = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set?.bind(input);
  act(() => {
    set?.(value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
