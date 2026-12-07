/**
 * @jest-environment jsdom
 * @jest-environment-options {"url":"https://apply.workable.com/huggingface/j/81B46579FE/apply/"}
 */
// End-to-end spec: drives runBoundedFill - the real content-script
// orchestration (site resolution -> boundary verify -> driver dispatch
// -> aa:report) - against the inspected Workable apply DOM. The driver
// spec covers runWorkableFill in isolation; this proves the whole path.
import type { ActiveFill } from '../../api/activeFill';
import {
  installCssEscape,
  mockVisibleRects,
  type SentReport,
} from '../../testkit/specHelpers';
import { WORKABLE_FORM, workableActiveFill } from '../../testkit/workableForm';

// jscpd:ignore-start - per-file jest.mock harness must live in each spec.
interface SentMessage {
  type: string;
  report?: SentReport;
}

const mockSentMessages: SentMessage[] = [];
const mockStorage = new Map<string, unknown>();
let mockActiveFill: ActiveFill | null = null;

jest.mock('wxt/browser', () => ({
  browser: {
    runtime: {
      sendMessage: jest.fn((message: SentMessage) => {
        mockSentMessages.push(message);
        if (message.type === 'aa:get-active-fill') {
          return Promise.resolve(mockActiveFill);
        }
        return Promise.resolve(undefined);
      }),
    },
    storage: {
      local: {
        get: jest.fn((key: string) =>
          Promise.resolve({ [key]: mockStorage.get(key) }),
        ),
        set: jest.fn((items: Record<string, unknown>) => {
          for (const [k, v] of Object.entries(items)) mockStorage.set(k, v);
          return Promise.resolve();
        }),
      },
    },
  },
}));

// jscpd:ignore-end

import { runBoundedFill } from '../runBoundedFill';

function reports(): SentReport[] {
  return mockSentMessages
    .filter((m) => m.type === 'aa:report')
    .map((m) => m.report as SentReport);
}

beforeAll(installCssEscape);

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockVisibleRects();
  mockSentMessages.length = 0;
  mockStorage.clear();
  mockActiveFill = null;
  document.body.innerHTML = '';
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('runBoundedFill - Workable apply page (end-to-end)', () => {
  it('resolves the site, verifies the boundary, fills, and reports done', async () => {
    const submitSpy = jest.fn();
    document.body.innerHTML = WORKABLE_FORM;
    document
      .querySelector('[data-ui="apply-button"]')
      ?.addEventListener('click', submitSpy);
    mockActiveFill = workableActiveFill();

    const run = runBoundedFill();
    await jest.advanceTimersByTimeAsync(5_000);
    await run;

    // Site resolution + host check + boundary verify + dispatch all ran:
    // exactly one terminal aa:report, done, one page.
    const sent = reports();
    expect(sent).toHaveLength(1);
    expect(sent[0]?.done).toBe(true);
    expect(sent[0]?.pageCount).toBe(1);
    expect(sent[0]?.blocker).toBeUndefined();

    const filledKeys = (sent[0]?.filled ?? []).map((f) => f.key);
    for (const key of [
      'firstname',
      'email',
      'input_phone',
      'cover_letter',
      'CA_2',
    ]) {
      expect(filledKeys).toContain(key);
    }

    expect(document.querySelector<HTMLInputElement>('#firstname')?.value).toBe(
      'Ada',
    );
    expect(document.querySelector<HTMLInputElement>('#email')?.value).toBe(
      'ada@example.com',
    );
    expect(
      document.querySelector<HTMLTextAreaElement>('#cover_letter')?.value,
    ).toBe('Cover letter body.');
    expect(
      document.querySelector<HTMLInputElement>('[name="CA_2"]')?.value,
    ).toBe('180000');

    // The type="submit" apply button was never clicked.
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it('stays inert on the posting page (no /apply suffix)', async () => {
    window.history.pushState({}, '', '/huggingface/j/81B46579FE');
    mockActiveFill = workableActiveFill();

    await runBoundedFill();

    expect(mockSentMessages).toEqual([]);
  });
});
