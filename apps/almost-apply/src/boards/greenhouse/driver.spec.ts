/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */
// jscpd:ignore-start - spec boilerplate (imports, jest.mock) must live in each spec file.
import type { ActiveFill } from '../../api/activeFill';
import {
  type BrowserMock,
  driverReports,
  type ReportMessage,
} from '../../testkit/boundedFillE2e';
import {
  expectBlockedFillReport,
  expectDoneFillReport,
  expectFieldValue,
  missedKeys,
} from '../../testkit/fillReportAssertions';
import {
  GREENHOUSE_APPLY_URL,
  GREENHOUSE_FORM,
  greenhouseActiveFill,
  installGreenhouseLocationOptions,
} from '../../testkit/greenhouseForm';
import {
  defaultSpecFor,
  installCssEscape,
  makeActiveFill,
  resetDriverSpecDom,
  restoreDriverSpecDom,
  siteEntryFor,
} from '../../testkit/specHelpers';
import { runGreenhouseFill } from './driver';

const CTX = {
  entry: siteEntryFor('greenhouse'),
  spec: defaultSpecFor('greenhouse'),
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

const APPLY_URL = GREENHOUSE_APPLY_URL;

beforeAll(() => {
  installCssEscape();
  installGreenhouseLocationOptions();
});

beforeEach(() => {
  resetDriverSpecDom('/figma/jobs/5426468004');
});

afterEach(restoreDriverSpecDom);

async function drive(active: ActiveFill): Promise<void> {
  const run = runGreenhouseFill(active, CTX);
  await jest.advanceTimersByTimeAsync(5_000);
  await run;
}

const EXPECTED_FILLED_KEYS = [
  'first_name',
  'last_name',
  'email',
  'phone',
  'candidate-location',
  'question_12497118004',
  'question_12497119004',
  'question_12497120004',
];

describe('runGreenhouseFill - real Greenhouse form structure', () => {
  it('fills every matchable field and reports done without clicking submit', async () => {
    const submitSpy = jest.fn();
    document.body.innerHTML = GREENHOUSE_FORM;
    document
      .querySelector('button[type="submit"]')
      ?.addEventListener('click', submitSpy);

    await drive(greenhouseActiveFill());

    const sent = driverReports(sendMessage);
    // File inputs and unanswered customs are reported as missed, not filled.
    expectDoneFillReport(sent, EXPECTED_FILLED_KEYS, [
      'resume',
      'g-recaptcha-response-100000',
    ]);

    expectFieldValue('#first_name', 'Ada');
    expectFieldValue('#email', 'ada@example.com');
    expectFieldValue('#question_12497120004', 'To design with Figmates.');

    // Neither Apply nor Submit application was ever clicked.
    expect(submitSpy).not.toHaveBeenCalled();
  });
});

describe('runGreenhouseFill - login wall', () => {
  it('reports a blocker and fills nothing on a login wall', async () => {
    window.history.pushState({}, '', '/users/sign_in');
    document.body.innerHTML = GREENHOUSE_FORM;

    await drive(
      makeActiveFill({
        runId: 11,
        provider: 'greenhouse',
        applyUrl: APPLY_URL,
        slots: { email: 'a@b.c' },
      }),
    );

    const sent = driverReports(sendMessage);
    expectBlockedFillReport(sent, 'login required');
    expectFieldValue('#email', '');
  });
});

describe('runGreenhouseFill - unmatched fields', () => {
  it('reports no-matching-answer for fields outside the slot table', async () => {
    document.body.innerHTML = `
      <form>
        <label for="shoe_size">Shoe size</label>
        <input id="shoe_size" />
        <button type="submit">Submit application</button>
      </form>`;

    await drive(greenhouseActiveFill());

    const sent = driverReports(sendMessage);
    expect(missedKeys(sent)).toContain('shoe_size');
    const shoe = sent
      .flatMap((r) => r.missed ?? [])
      .find((m) => m.key === 'shoe_size');
    expect(shoe?.reason).toBe('no matching answer');
  });
});
