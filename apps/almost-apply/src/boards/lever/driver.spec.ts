/** @jest-environment jsdom */
// jscpd:ignore-start - spec boilerplate (imports, jest.mock) must live in each spec file.
import type { ActiveFill } from '../../api/activeFill';
import {
  expectBlockedFillReport,
  expectDoneFillReport,
  expectFieldValue,
} from '../../testkit/fillReportAssertions';
import { LEVER_FORM, leverActiveFill } from '../../testkit/leverForm';
import {
  type BrowserMock,
  defaultSpecFor,
  driverReports,
  installCssEscape,
  type ReportMessage,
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
  'cards[079aa22b-4938-4a51-9440-350467201600][field1]',
];

describe('runLeverFill - real Lever apply form structure', () => {
  it('fills every matchable field and reports done without clicking submit', async () => {
    const submitSpy = jest.fn();
    document.body.innerHTML = LEVER_FORM;
    document.querySelector('#btn-submit')?.addEventListener('click', submitSpy);

    await drive(leverActiveFill());

    const sent = driverReports(sendMessage);
    // File inputs, company, EEO selects and unanswered customs are missed.
    expectDoneFillReport(sent, EXPECTED_FILLED_KEYS, ['resume', 'org']);

    expectFieldValue('[name="name"]', 'Ada Lovelace');
    expectFieldValue('[name="email"]', 'ada@example.com');
    expectFieldValue(
      '[name="cards[079aa22b-4938-4a51-9440-350467201600][field1]"]',
      'Because the role matches my experience.',
    );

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
