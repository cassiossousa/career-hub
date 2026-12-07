/** @jest-environment jsdom */
// jscpd:ignore-start - spec boilerplate (imports, jest.mock) must live in each spec file.
import type { ActiveFill } from '../../api/activeFill';
import {
  expectBlockedFillReport,
  expectDoneFillReport,
  expectFieldValue,
} from '../../testkit/fillReportAssertions';
import {
  type BrowserMock,
  defaultSpecFor,
  driverReports,
  installCssEscape,
  makeActiveFill,
  makeFormField,
  type ReportMessage,
  resetDriverSpecDom,
  restoreDriverSpecDom,
  siteEntryFor,
} from '../../testkit/specHelpers';
import { WORKABLE_FORM } from '../../testkit/workableForm';
import { runWorkableFill } from './driver';

const CTX = {
  entry: siteEntryFor('workable'),
  spec: defaultSpecFor('workable'),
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

const APPLY_URL = 'https://apply.workable.com/huggingface/j/81B46579FE/apply/';

function workableFill(): ActiveFill {
  return makeActiveFill({
    runId: 22,
    provider: 'workable',
    applyUrl: APPLY_URL,
    slots: {
      first_name: 'Ada',
      email: 'ada@example.com',
      phone: '+5511999999999',
      salary_expectation: '180000',
    },
    formFields: [
      makeFormField({
        key: 'cover_letter',
        label: 'Cover letter',
        kind: 'textarea',
      }),
    ],
    proposedAnswers: {
      cover_letter: {
        source: 'resume',
        confidence: 0.9,
        value: 'Cover letter body.',
      },
    },
  });
}

beforeAll(installCssEscape);

beforeEach(() => {
  resetDriverSpecDom('/huggingface/j/81B46579FE/apply/');
});

afterEach(restoreDriverSpecDom);

async function drive(active: ActiveFill): Promise<void> {
  const run = runWorkableFill(active, CTX);
  await jest.advanceTimersByTimeAsync(5_000);
  await run;
}

const EXPECTED_FILLED_KEYS = [
  'firstname',
  'email',
  'input_phone',
  'cover_letter',
  'CA_2',
];

describe('runWorkableFill - real Workable apply form structure', () => {
  it('fills every matchable field and reports done without clicking submit', async () => {
    const submitSpy = jest.fn();
    document.body.innerHTML = WORKABLE_FORM;
    document
      .querySelector('[data-ui="apply-button"]')
      ?.addEventListener('click', submitSpy);

    await drive(workableFill());

    const sent = driverReports(sendMessage);
    // File inputs, address, hidden combobox backing input, radios,
    // checkboxes and the GDPR consent stay untouched.
    expectDoneFillReport(sent, EXPECTED_FILLED_KEYS, [
      'input_files_resume',
      'address',
      'g1',
    ]);

    expectFieldValue('#firstname', 'Ada');
    expectFieldValue('#email', 'ada@example.com');
    expectFieldValue('#input_phone', '+5511999999999');
    expectFieldValue('#cover_letter', 'Cover letter body.');
    expectFieldValue('[name="CA_2"]', '180000');

    // The type="submit" apply button was never clicked.
    expect(submitSpy).not.toHaveBeenCalled();
  });
});

describe('runWorkableFill - boundary missing', () => {
  it('refuses to fill when the submit-limit control is absent', async () => {
    document.body.innerHTML = `
      <form data-ui="application-form">
        <input id="email" name="email" />
        <button type="button">Next</button>
      </form>`;

    await drive(workableFill());

    const sent = driverReports(sendMessage);
    expectBlockedFillReport(sent, 'submit boundary not found');
    expectFieldValue('#email', '');
  });
});
