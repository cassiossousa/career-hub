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

// Mirrors the real Lever apply page inspected on
// jobs.lever.co/leverdemo31341/44bb4814-7712-4d02-868a-733a5f82e3db/apply
// (2026-12-06): labels are <div class="application-label"> (not <label>
// elements), inputs carry data-qa + name attrs, custom questions are
// cards[{uuid}][fieldN], EEO selects are eeo[*], and the submit control is
// <button id="btn-submit" type="button"> - JS-handled, never type=submit.
const LEVER_FORM = `
  <form>
    <div class="application-label">Resume/CV</div>
    <input type="file" name="resume" />
    <div class="application-label">Full name</div>
    <input data-qa="name-input" name="name" required />
    <div class="application-label">Email</div>
    <input name="email" data-qa="email-input" type="email" required />
    <div class="application-label">Phone</div>
    <input name="phone" data-qa="phone-input" type="text" />
    <div class="application-label">Current location</div>
    <input class="location-input" id="location-input" type="text" maxlength="100" name="location" />
    <div class="application-label">Current company</div>
    <input name="org" data-qa="org-input" type="text" />
    <div class="application-label">Links</div>
    <div class="application-label">LinkedIn URL</div>
    <input type="text" name="urls[LinkedIn]" />
    <div class="application-label">Education</div>
    <select name="cards[3ff42316-79ec-4d7c-853e-572347e3a28b][field0]">
      <option value="">Select...</option>
      <option value="bachelors">Bachelor's degree</option>
      <option value="masters">Master's degree</option>
    </select>
    <div class="application-label">How many years of experience do you have developing and/or managing facility-based energy efficiency design and MEP retrofit projects</div>
    <div class="application-field">
      <label><input type="checkbox" name="cards[c1ce6310-c81c-470c-abf7-48f9d598b8ee][field0][]" value="HVAC design in existing buildings" /> HVAC design in existing buildings</label>
      <label><input type="checkbox" name="cards[c1ce6310-c81c-470c-abf7-48f9d598b8ee][field0][]" value="Variable Refrigerant Flow (VRF)" /> Variable Refrigerant Flow (VRF)</label>
    </div>
    <div class="application-label">Why do you want to work at Demo Site?</div>
    <textarea name="cards[079aa22b-4938-4a51-9440-350467201600][field1]"></textarea>
    <div class="eeo-survey">
      <div class="application-label">Gender</div>
      <select name="eeo[gender]">
        <option value="">Select ...</option>
        <option value="female">Female</option>
        <option value="male">Male</option>
      </select>
      <div class="application-label">Veteran status</div>
      <select name="eeo[veteran]">
        <option value="">Select ...</option>
        <option value="veteran">I am a veteran</option>
        <option value="not_veteran">I am not a veteran</option>
      </select>
    </div>
    <button id="btn-submit" type="button" class="postings-btn template-btn-submit cerulean" data-qa="btn-submit">Submit application</button>
  </form>`;

const APPLY_URL =
  'https://jobs.lever.co/leverdemo31341/44bb4814-7712-4d02-868a-733a5f82e3db/apply';

function leverFill(): ActiveFill {
  return makeActiveFill({
    runId: 21,
    provider: 'lever',
    applyUrl: APPLY_URL,
    slots: {
      full_name: 'Ada Lovelace',
      email: 'ada@example.com',
      phone: '+5511999999999',
      location: 'São Paulo',
      linkedin: 'https://linkedin.com/in/ada',
    },
    formFields: [
      makeFormField({
        key: 'cards[079aa22b-4938-4a51-9440-350467201600][field1]',
        label: 'Why do you want to work at Demo Site?',
      }),
    ],
    proposedAnswers: {
      'cards[079aa22b-4938-4a51-9440-350467201600][field1]': {
        source: 'resume',
        confidence: 0.9,
        value: 'Because the role matches my experience.',
      },
    },
  });
}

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

    await drive(leverFill());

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

    await drive(leverFill());

    const sent = driverReports(sendMessage);
    expectBlockedFillReport(sent, 'submit boundary not found');
    expectFieldValue('[name="email"]', '');
  });
});
