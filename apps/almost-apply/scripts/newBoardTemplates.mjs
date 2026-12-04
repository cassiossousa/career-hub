export function toPascal(kebab) {
  return kebab
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

export function driverSource(name, pascal) {
  return `import type { ActiveFill } from '../../api/activeFill';
import type { FillFieldReport } from '../../api/types';
import { fillFields } from '../../fill/answers';
import { extractFields } from '../../fill/fields';
import { hasLoginWall } from '../../fill/navigation';
import { reportFill } from '../../messaging/report';
import { authorizePageFill, type DriverContext } from '../boundary';

const SETTLE_MS = 900;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * TODO(${name}): describe the board's apply flow (single page vs wizard,
 * settle behavior, login-wall signals) after inspecting the real DOM -
 * never guess the structure. NEVER click submit-like controls: the human
 * always presses submit.
 */
export async function run${pascal}Fill(
  active: ActiveFill,
  ctx: DriverContext,
): Promise<void> {
  const filled: FillFieldReport[] = [];
  const missed: FillFieldReport[] = [];

  if (hasLoginWall()) {
    await reportFill(active, {
      filled,
      missed,
      done: false,
      blocker: 'login required - sign in, then retry the fill',
      pageCount: 0,
    });
    return;
  }

  // TODO(${name}): replace the fixed settle with whatever the real board
  // needs (field mount wait, wizard step detection, ...).
  await sleep(SETTLE_MS);

  // Hard gate: no verified submit boundary => no fills at all.
  const permit = authorizePageFill(ctx.entry, ctx.spec, document);
  if (!permit) {
    await reportFill(active, {
      filled,
      missed,
      done: false,
      blocker: \`submit boundary not found on \${ctx.entry.siteId} - refusing to fill\`,
      pageCount: 0,
    });
    return;
  }

  const fields = extractFields();
  await fillFields(fields, {
    active,
    grant: { permit, spec: ctx.spec },
    filled,
    missed,
  });

  await reportFill(active, { filled, missed, done: true, pageCount: 1 });
}
`;
}

export function specSource(name, pascal) {
  return `/** @jest-environment jsdom */
// jscpd:ignore-start - spec boilerplate (imports, jest.mock) must live in each spec file.
import type { ActiveFill } from '../../api/activeFill';
import {
  type BrowserMock,
  driverReports,
  installCssEscape,
  makeActiveFill,
  makeFormField,
  type ReportMessage,
  resetDriverSpecDom,
  restoreDriverSpecDom,
  type SentReport,
  siteEntryFor,
} from '../../testkit/specHelpers';
import { run${pascal}Fill } from './driver';

// TODO(${name}): replace with the real board DOM captured during inspection -
// the mock must mirror observed structure, not an idealized form.
const BOARD_FORM = \`
  <form>
    <label for="email">Email*</label>
    <input id="email" aria-label="Email" />
    <button type="submit">Submit application</button>
  </form>\`;

const APPLY_URL = 'https://TODO-YOUR-BOARD-HOST.example.com/jobs/1';

const CTX = {
  entry: siteEntryFor('${name}'),
  // Inline spec: the scaffolded registry entry ships defaultSpec: null, so
  // defaultSpecFor('${name}') would throw until a real spec is defined.
  spec: { selector: 'button[type="submit"]' },
};

jest.mock('wxt/browser', () => ({
  browser: {
    runtime: {
      sendMessage: jest.fn<Promise<void>, [ReportMessage]>(),
    },
  },
}));

const { browser: browserMock } = jest.requireMock<BrowserMock>('wxt/browser');
const sendMessage = browserMock.runtime.sendMessage;
// jscpd:ignore-end

function boardFill(): ActiveFill {
  return makeActiveFill({
    runId: 1,
    provider: '${name}',
    applyUrl: APPLY_URL,
    slots: { email: 'ada@example.com' },
    formFields: [makeFormField({ key: 'email', label: 'Email' })],
  });
}

beforeAll(installCssEscape);

beforeEach(() => {
  resetDriverSpecDom('/jobs/1');
});

afterEach(restoreDriverSpecDom);

async function drive(active: ActiveFill): Promise<void> {
  const run = run${pascal}Fill(active, CTX);
  await jest.advanceTimersByTimeAsync(5_000);
  await run;
}

describe('run${pascal}Fill', () => {
  it('fills matchable fields, reports done, never clicks submit', async () => {
    const submitSpy = jest.fn();
    document.body.innerHTML = BOARD_FORM;
    document
      .querySelector('button[type="submit"]')
      ?.addEventListener('click', submitSpy);

    await drive(boardFill());

    const sent: SentReport[] = driverReports(sendMessage);
    expect(sent.at(-1)?.done).toBe(true);
    expect(submitSpy).not.toHaveBeenCalled();
  });
});
`;
}

export function entrypointSource(name) {
  return `import { defineContentScript } from 'wxt/utils/define-content-script';
import { runBoundedFill } from '../src/boards/runBoundedFill';

export default defineContentScript({
  // TODO(${name}): replace with the real board host patterns observed during
  // DOM inspection (e.g. 'https://boards.example.com/*').
  matches: ['https://TODO-YOUR-BOARD-HOST.example.com/*'],
  runAt: 'document_idle',
  main() {
    // Site/path gating lives in the boundary registry - non-application
    // pages resolve to no entry and stay inert.
    void runBoundedFill();
  },
});
`;
}
