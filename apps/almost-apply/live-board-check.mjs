// Live-board smoke check (NOT a committed spec): loads the built chrome-mv3
// extension, seeds an active fill pointing at a real board apply page,
// opens it, and reports what the driver did. Never submits - the human
// invariant is asserted by dumping the submit controls untouched.
// Usage: node apps/almost-apply/live-board-check.mjs [workable|greenhouse|lever]

import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EXTENSION_DIR = path.join(HERE, '.output', 'chrome-mv3');
const FIXED = '2026-01-01T00:00:00.000Z';

const field = (key, label, kind = 'text') => ({
  key,
  label,
  kind,
  required: false,
  options: [],
  section: null,
});
const answer = (value) => ({ source: 'resume', confidence: 0.9, value });

const BOARDS = {
  workable: {
    applyUrl: 'https://apply.workable.com/huggingface/j/81B46579FE/apply/',
    provider: 'workable',
    runId: 9001,
    slots: {
      first_name: 'E2E',
      last_name: 'Check',
      email: 'e2e-check@example.com',
      phone: '+15550001111',
      salary_expectation: '1',
    },
    formFields: [field('cover_letter', 'Cover letter', 'textarea')],
    proposedAnswers: {
      cover_letter: answer('E2E live check - not a real application.'),
    },
  },
  greenhouse: {
    applyUrl: 'https://job-boards.greenhouse.io/figma/jobs/5426468004',
    provider: 'greenhouse',
    runId: 9002,
    slots: {
      first_name: 'E2E',
      last_name: 'Check',
      email: 'e2e-check@example.com',
      phone: '+15550001111',
      location: 'São Paulo',
      linkedin: 'https://linkedin.com/in/e2e-check',
      website: 'https://e2e-check.dev',
    },
    formFields: [
      field('why_figma', 'Why do you want to join Figma?', 'textarea'),
    ],
    proposedAnswers: {
      why_figma: answer('E2E live check - not a real application.'),
    },
  },
  lever: {
    applyUrl:
      'https://jobs.lever.co/leverdemo31341/44bb4814-7712-4d02-868a-733a5f82e3db/apply',
    provider: 'lever',
    runId: 9003,
    slots: {
      full_name: 'E2E Check',
      email: 'e2e-check@example.com',
      phone: '+15550001111',
      location: 'São Paulo',
      linkedin: 'https://linkedin.com/in/e2e-check',
    },
    // Mirrors what the backend Lever adapter now emits: standard fields
    // plus cards[{id}][field{N}] rows for the posting's custom questions.
    formFields: [
      field('org', 'Current company'),
      field(
        'cards[3ff42316-79ec-4d7c-853e-572347e3a28b][field0]',
        'What is your highest level of education?',
        'select',
      ),
      field(
        'cards[c1ce6310-c81c-470c-abf7-48f9d598b8ee][field0]',
        'How many years of experience do you have?',
        'select',
      ),
      field(
        'cards[079aa22b-4938-4a51-9440-350467201600][field0]',
        'How many years of experience do you have developing and/or managing facility-based energy efficiency design and MEP retrofit projects',
        'select',
      ),
      field(
        'cards[079aa22b-4938-4a51-9440-350467201600][field1]',
        'Select areas in which you have previous experience/credentials',
        'multiselect',
      ),
    ],
    proposedAnswers: {
      org: answer('E2E Check Org'),
      'cards[3ff42316-79ec-4d7c-853e-572347e3a28b][field0]': answer(
        'Bachelor\u2019s degree',
      ),
      'cards[c1ce6310-c81c-470c-abf7-48f9d598b8ee][field0]':
        answer('2 - 5 years'),
      'cards[079aa22b-4938-4a51-9440-350467201600][field0]':
        answer('3-5 years'),
      'cards[079aa22b-4938-4a51-9440-350467201600][field1]': answer(
        'HVAC design in existing buildings, ASHRAE Level II energy audits',
      ),
    },
  },
};

const boardName = process.argv[2] ?? 'workable';
const board = BOARDS[boardName];
if (!board) {
  console.error(
    `unknown board "${boardName}" - expected one of: ${Object.keys(BOARDS).join(', ')}`,
  );
  process.exit(1);
}

const activeFill = {
  runId: board.runId,
  startedAt: FIXED,
  plan: {
    applyUrl: board.applyUrl,
    slots: board.slots,
    run: {
      id: board.runId,
      applicationId: 1,
      jobId: 2,
      status: 'awaiting_fill',
      provider: board.provider,
      attempt: 1,
      formFields: board.formFields,
      proposedAnswers: board.proposedAnswers,
      result: null,
      artifacts: {},
      error: null,
      createdAt: FIXED,
      updatedAt: FIXED,
      submittedAt: null,
    },
  },
};

// Local capture server: the extension's aa:report POSTs land here so the
// run's filled/missed/blocker outcome is visible without a real API key.
const capturedReports = [];
const apiServer = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    capturedReports.push({ url: req.url, body: body.slice(0, 4000) });
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end('{}');
  });
});
await new Promise((resolve) => apiServer.listen(0, '127.0.0.1', resolve));
const apiBaseUrl = `http://127.0.0.1:${apiServer.address().port}`;

const userDataDir = mkdtempSync(path.join(tmpdir(), 'aa-live-'));
const context = await chromium.launchPersistentContext(userDataDir, {
  channel: 'chromium',
  headless: false,
  args: [
    `--disable-extensions-except=${EXTENSION_DIR}`,
    `--load-extension=${EXTENSION_DIR}`,
  ],
});

try {
  let worker = context.serviceWorkers()[0];
  if (!worker) worker = await context.waitForEvent('serviceworker');
  const extensionId = new URL(worker.url()).host;

  // Grant the optional host permission for the local capture origin via
  // the extension's own options page, then seed settings + activeFill.
  const optionsPage = await context.newPage();
  await optionsPage.goto(`chrome-extension://${extensionId}/options.html`);
  const granted = await optionsPage.evaluate(async (origin) => {
    return self.chrome.permissions.request({
      origins: [`${origin}/*`],
    });
  }, apiBaseUrl);
  console.log(`optional host permission for ${apiBaseUrl}: ${granted}`);
  await optionsPage.close();

  await worker.evaluate(
    ({ fill, base }) => {
      return Promise.all([
        self.chrome.storage.session.set({ 'almostApply.activeFill': fill }),
        self.chrome.storage.local.set({
          'almostApply.settings': { apiBaseUrl: base, apiKey: 'e2e' },
        }),
      ]);
    },
    { fill: activeFill, base: apiBaseUrl },
  );
  console.log(
    `seeded activeFill + apiBaseUrl=${apiBaseUrl} for ${board.applyUrl}`,
  );

  const page = await context.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('[page error]', m.text());
  });
  await page.goto(board.applyUrl, { waitUntil: 'domcontentloaded' });

  // SPAs render the form async; give it time, then let the driver's
  // settle + fill run.
  await page
    .waitForSelector('form', { timeout: 30_000 })
    .catch(() => console.log('WARN: no <form> appeared'));
  await page.waitForTimeout(8_000);

  const state = await page.evaluate(() => ({
    url: location.href,
    buttons: Array.from(
      document.querySelectorAll('button, input[type="submit"]'),
    ).map((b) => ({
      type: b.getAttribute('type'),
      text: (b.textContent ?? b.getAttribute('value') ?? '')
        .trim()
        .slice(0, 60),
    })),
  }));
  console.log('url:', state.url);
  console.log('buttons:', JSON.stringify(state.buttons));

  const allFields = await page.evaluate(() => {
    return Array.from(
      document.querySelectorAll('input, textarea, select, [role="combobox"]'),
    )
      .filter((el) => el.type !== 'hidden')
      .map((el) => {
        const lb = el.getAttribute('aria-labelledby');
        const label = lb
          ? lb
              .split(/\s+/)
              .map((id) => document.getElementById(id)?.textContent ?? '')
              .join(' ')
              .trim()
          : (el.getAttribute('aria-label') ??
            el.getAttribute('name') ??
            el.id ??
            '');
        return {
          name: el.getAttribute('name') ?? el.id,
          type: el.type ?? el.getAttribute('role'),
          label: label.slice(0, 60),
          value: (el.value ?? '').slice(0, 60),
          checked: el.checked ?? null,
        };
      });
  });
  console.log('all fields:', JSON.stringify(allFields, null, 1));

  const filled = allFields.filter(
    (f) =>
      f.value.length > 0 &&
      f.type !== 'file' &&
      (f.type !== 'radio' && f.type !== 'checkbox' ? true : f.checked),
  );
  console.log(`fields with values: ${filled.length}`);
  console.log(
    'filled:',
    filled.map((f) => `${f.name}="${f.value}"`).join(', '),
  );

  const locationProbe = await page.evaluate(() => {
    const el =
      document.querySelector('#candidate-location') ??
      document.querySelector('[name="location"]');
    if (!el) return null;
    return {
      outer: el.outerHTML.slice(0, 400),
      readonly: el.readOnly,
      disabled: el.disabled,
      parentClass: el.parentElement?.className?.slice(0, 120) ?? null,
      grandparentClass:
        el.parentElement?.parentElement?.className?.slice(0, 120) ?? null,
    };
  });
  console.log('location-field probe:', JSON.stringify(locationProbe, null, 1));

  console.log('captured reports:', JSON.stringify(capturedReports, null, 1));
} finally {
  apiServer.close();
  await context.close();
  rmSync(userDataDir, { recursive: true, force: true });
}
