/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */
// @regression-guard: Lever driver fills the inspected apply DOM and reports done without clicking submit.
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
} from '../../testkit/fillReportAssertions';
import { leverActiveFill } from '../../testkit/leverActiveFill';
import { LEVER_FORM } from '../../testkit/leverFormDom';
import {
  defaultSpecFor,
  installCssEscape,
  resetDriverSpecDom,
  restoreDriverSpecDom,
  siteEntryFor,
} from '../../testkit/specHelpers';
import { runLeverFill } from './driver';

const CTX = {
  entry: siteEntryFor('lever'),
  spec: defaultSpecFor('lever'),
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
    '/leverdemo31341/44bb4814-7712-4d02-868a-733a5f82e3db/apply',
  );
});

afterEach(restoreDriverSpecDom);

async function drive(active: ActiveFill): Promise<void> {
  const run = runLeverFill(active, CTX);
  await jest.advanceTimersByTimeAsync(5_000);
  await run;
}

const EXPECTED_FILLED_KEYS = [
  'name',
  'email',
  'phone',
  'location-input',
  'urls[LinkedIn]',
  'cards[3ff42316-79ec-4d7c-853e-572347e3a28b][field0]',
  'cards[c1ce6310-c81c-470c-abf7-48f9d598b8ee][field0]',
  'cards[079aa22b-4938-4a51-9440-350467201600][field0]',
  'cards[079aa22b-4938-4a51-9440-350467201600][field1]',
];

const RADIO_GROUP =
  'input[name="cards[079aa22b-4938-4a51-9440-350467201600][field0]"]';
const CHECKBOX_GROUP =
  'input[name="cards[079aa22b-4938-4a51-9440-350467201600][field1]"]';

describe('runLeverFill - real Lever apply form structure', () => {
  it('fills every matchable field and reports done without clicking submit', async () => {
    const submitSpy = jest.fn();
    document.body.innerHTML = LEVER_FORM;
    document.querySelector('#btn-submit')?.addEventListener('click', submitSpy);

    await drive(leverActiveFill());

    const sent = driverReports(sendMessage);
    // File inputs, company, EEO selects, consent and unanswered customs miss.
    expectDoneFillReport(sent, EXPECTED_FILLED_KEYS, [
      'resume',
      'org',
      'eeo[gender]',
      'eeo[race]',
      'eeo[veteran]',
      'consent[marketing]',
    ]);

    expectFieldValue('[name="name"]', 'Ada Lovelace');
    expectFieldValue('[name="email"]', 'ada@example.com');
    expectFieldValue(
      '[name="cards[3ff42316-79ec-4d7c-853e-572347e3a28b][field0]"]',
      'Bachelor\u2019s degree',
    );
    expectFieldValue(
      '[name="cards[c1ce6310-c81c-470c-abf7-48f9d598b8ee][field0]"]',
      '2 - 5 years',
    );

    // Group-aware fill: the multiple-choice radio picks the proposed
    // option and the multiple-select checks every matching part.
    expect(
      document.querySelector<HTMLInputElement>(
        `${RADIO_GROUP}[value="3-5 years"]`,
      )?.checked,
    ).toBe(true);
    const checkedOptions = Array.from(
      document.querySelectorAll<HTMLInputElement>(`${CHECKBOX_GROUP}:checked`),
    ).map((input) => input.value);
    expect(checkedOptions).toEqual([
      'HVAC design in existing buildings',
      'ASHRAE Level II energy audits',
    ]);

    // The JS-handled Submit application button was never clicked.
    expect(submitSpy).not.toHaveBeenCalled();
  });
});

describe('runLeverFill - boundary missing', () => {
  it('refuses to fill when the submit-limit control is absent', async () => {
    document.body.innerHTML = `
      <form>
        <input name="email" />
        <button type="button">Next</button>
      </form>`;

    await drive(leverActiveFill());

    const sent = driverReports(sendMessage);
    expectBlockedFillReport(sent, 'submit boundary not found');
    expectFieldValue('[name="email"]', '');
  });
});
