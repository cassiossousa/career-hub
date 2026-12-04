/** @jest-environment jsdom */
// jscpd:ignore-start - spec boilerplate (imports, jest.mock) must live in each spec file.
import type { ActiveFill } from '../../api/activeFill';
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
  type SentReport,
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

// Mirrors the real Greenhouse job-boards apply form inspected on
// job-boards.greenhouse.io/figma/jobs/5426468004 (2026-12-02): ids,
// aria-labels and label texts as rendered.
const GREENHOUSE_FORM = `
  <form id="application-form">
    <label for="first_name">First Name*</label>
    <input id="first_name" aria-label="First Name" />
    <label for="last_name">Last Name*</label>
    <input id="last_name" aria-label="Last Name" />
    <label for="email">Email*</label>
    <input id="email" aria-label="Email" />
    <label for="country">Country*</label>
    <input id="country" />
    <label for="phone">Phone*</label>
    <input id="phone" type="tel" aria-label="Phone" />
    <label for="candidate-location">Location (City)*</label>
    <input id="candidate-location" />
    <label for="resume">Attach</label>
    <input id="resume" type="file" />
    <label for="question_12497118004">LinkedIn Profile</label>
    <input id="question_12497118004" aria-label="LinkedIn Profile" />
    <label for="question_12497119004">Other Website</label>
    <input id="question_12497119004" aria-label="Other Website" />
    <label for="question_12497120004">Why do you want to join Figma?*</label>
    <textarea id="question_12497120004" aria-label="Why do you want to join Figma?"></textarea>
    <label for="question_12497121004">Pronouns</label>
    <input id="question_12497121004" aria-label="Pronouns" />
    <label for="question_12497122004">Additional Information</label>
    <textarea id="question_12497122004" aria-label="Additional Information"></textarea>
    <label for="question_12497123004">From where do you intend to work? *</label>
    <input id="question_12497123004" aria-label="From where do you intend to work? " />
    <label for="question_12497124004">Preferred First Name</label>
    <input id="question_12497124004" aria-label="Preferred First Name" />
    <label for="question_12497125004">Are you authorized to work in the country for which you apply?*</label>
    <input id="question_12497125004" />
    <label for="gender">Gender</label>
    <input id="gender" />
    <label for="veteran_status">Veteran Status</label>
    <input id="veteran_status" />
    <textarea name="g-recaptcha-response" id="g-recaptcha-response-100000"></textarea>
    <button type="button">Apply</button>
    <button type="submit">Submit application</button>
  </form>`;

const APPLY_URL = 'https://job-boards.greenhouse.io/figma/jobs/5426468004';

function filledKeys(sent: SentReport[]): string[] {
  return sent.flatMap((r) => (r.filled ?? []).map((f) => f.key));
}

function missedKeys(sent: SentReport[]): string[] {
  return sent.flatMap((r) => (r.missed ?? []).map((m) => m.key));
}

function expectFieldValue(selector: string, value: string): void {
  expect(
    document.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)
      ?.value,
  ).toBe(value);
}

function greenhouseFill(): ActiveFill {
  return makeActiveFill({
    runId: 11,
    provider: 'greenhouse',
    applyUrl: APPLY_URL,
    slots: {
      first_name: 'Ada',
      last_name: 'Lovelace',
      email: 'ada@example.com',
      phone: '+5511999999999',
      location: 'São Paulo',
      linkedin: 'https://linkedin.com/in/ada',
      website: 'https://ada.dev',
    },
    formFields: [
      makeFormField({
        key: 'why_figma',
        label: 'Why do you want to join Figma?',
      }),
    ],
    proposedAnswers: {
      why_figma: {
        source: 'resume',
        confidence: 0.9,
        value: 'To design with Figmates.',
      },
    },
  });
}

beforeAll(installCssEscape);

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

    await drive(greenhouseFill());

    const sent = driverReports(sendMessage);
    expect(sent.at(-1)?.done).toBe(true);
    expect(sent.at(-1)?.pageCount).toBe(1);

    const filled = filledKeys(sent);
    for (const key of EXPECTED_FILLED_KEYS) {
      expect(filled).toContain(key);
    }

    expectFieldValue('#first_name', 'Ada');
    expectFieldValue('#email', 'ada@example.com');
    expectFieldValue('#question_12497120004', 'To design with Figmates.');

    // File inputs and unanswered customs are reported as missed, not filled.
    const missed = missedKeys(sent);
    expect(missed).toContain('resume');
    expect(missed).toContain('g-recaptcha-response-100000');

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
    expect(sent).toHaveLength(1);
    expect(sent[0]?.done).toBe(false);
    expect(sent[0]?.blocker).toContain('login required');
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

    await drive(greenhouseFill());

    const sent = driverReports(sendMessage);
    expect(missedKeys(sent)).toContain('shoe_size');
    const shoe = sent
      .flatMap((r) => r.missed ?? [])
      .find((m) => m.key === 'shoe_size');
    expect(shoe?.reason).toBe('no matching answer');
  });
});
