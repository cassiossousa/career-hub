/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */
// jscpd:ignore-start - spec boilerplate (imports, jest.mock) must live in each spec file.
import type { ActiveFill } from '../../api/activeFill';
import { ASHBY_FORM, ashbyActiveFill } from '../../testkit/ashbyForm';
import {
  type BrowserMock,
  driverReports,
  type ReportMessage,
} from '../../testkit/boundedFillE2e';
import {
  expectBlockedFillReport,
  expectDoneFillReport,
  expectFieldValue,
} from '../../testkit/fillReportAssertions';
import {
  defaultSpecFor,
  installCssEscape,
  resetDriverSpecDom,
  restoreDriverSpecDom,
  siteEntryFor,
} from '../../testkit/specHelpers';
import { runAshbyFill } from './driver';

const CTX = {
  entry: siteEntryFor('ashby'),
  spec: defaultSpecFor('ashby'),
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

beforeAll(installCssEscape);

beforeEach(() => {
  resetDriverSpecDom(
    '/openai/8fb1615c-34bf-47c4-a1d1-b7b2f836bbd3/application',
  );
});

afterEach(restoreDriverSpecDom);

async function drive(active: ActiveFill): Promise<void> {
  const run = runAshbyFill(active, CTX);
  await jest.advanceTimersByTimeAsync(15_000);
  await run;
}

const EXPECTED_FILLED_KEYS = [
  '_systemfield_name',
  '11111111-2222-3333-4444-555555555501',
  '_systemfield_email',
  '11111111-2222-3333-4444-555555555502',
  '11111111-2222-3333-4444-555555555503',
];

describe('runAshbyFill - real Ashby application form structure', () => {
  it('fills every matchable field and reports done without clicking submit', async () => {
    const submitSpy = jest.fn();
    document.body.innerHTML = ASHBY_FORM;
    document
      .querySelector('button[type="submit"]')
      ?.addEventListener('click', submitSpy);

    await drive(ashbyActiveFill());

    const sent = driverReports(sendMessage);
    // File input, unmatched custom questions, the yes/no checkbox backing
    // input, the certification checkbox and the recaptcha textarea stay
    // untouched.
    expectDoneFillReport(sent, EXPECTED_FILLED_KEYS, [
      '_systemfield_resume',
      '11111111-2222-3333-4444-555555555506',
      '11111111-2222-3333-4444-555555555508-labeled-checkbox-0',
      'g-recaptcha-response',
    ]);

    expectFieldValue('#_systemfield_name', 'Ada Lovelace');
    expectFieldValue('#_systemfield_email', 'ada@example.com');
    expectFieldValue(
      '[id="11111111-2222-3333-4444-555555555501"]',
      'Ada Lovelace',
    );
    expectFieldValue(
      '[id="11111111-2222-3333-4444-555555555502"]',
      '+5511999999999',
    );
    expectFieldValue(
      '[id="11111111-2222-3333-4444-555555555503"]',
      'https://www.linkedin.com/in/ada',
    );

    // The type="submit" apply button was never clicked.
    expect(submitSpy).not.toHaveBeenCalled();
  });
});

describe('runAshbyFill - boundary missing', () => {
  it('refuses to fill when the submit control is absent', async () => {
    document.body.innerHTML = `
      <div id="form">
        <div class="_jobPostingForm_x">
          <div class="_fieldEntry_y">
            <label for="_systemfield_email">Email</label>
            <input id="_systemfield_email" name="_systemfield_email" type="email">
          </div>
        </div>
        <button type="button">Save</button>
      </div>`;

    await drive(ashbyActiveFill());

    const sent = driverReports(sendMessage);
    expectBlockedFillReport(sent, 'submit boundary not found');
    expectFieldValue('#_systemfield_email', '');
  });
});
