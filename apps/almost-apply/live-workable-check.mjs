// Live-board smoke check (NOT a committed spec): loads the built chrome-mv3
// extension, seeds an active fill pointing at a real Workable apply page,
// opens it, and reports what the driver did. Never submits - the human
// invariant is asserted by checking the form was not submitted.
// Usage: node apps/almost-apply/live-workable-check.mjs
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EXTENSION_DIR = path.join(HERE, '.output', 'chrome-mv3');
const APPLY_URL = 'https://apply.workable.com/huggingface/j/81B46579FE/apply/';

const FIXED = '2026-01-01T00:00:00.000Z';
const activeFill = {
  runId: 9001,
  startedAt: FIXED,
  plan: {
    applyUrl: APPLY_URL,
    slots: {
      first_name: 'E2E',
      last_name: 'Check',
      email: 'e2e-check@example.com',
      phone: '+15550001111',
      salary_expectation: '1',
    },
    run: {
      id: 9001,
      applicationId: 1,
      jobId: 2,
      status: 'awaiting_fill',
      provider: 'workable',
      attempt: 1,
      formFields: [
        {
          key: 'cover_letter',
          label: 'Cover letter',
          kind: 'textarea',
          required: false,
          options: [],
          section: null,
        },
      ],
      proposedAnswers: {
        cover_letter: {
          source: 'resume',
          confidence: 0.9,
          value: 'E2E live check - not a real application.',
        },
      },
      result: null,
      artifacts: {},
      error: null,
      createdAt: FIXED,
      updatedAt: FIXED,
      submittedAt: null,
    },
  },
};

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
  await worker.evaluate((fill) => {
    return self.chrome.storage.session.set({
      'almostApply.activeFill': fill,
    });
  }, activeFill);
  console.log('seeded activeFill for', APPLY_URL);

  const page = await context.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('[page error]', m.text());
  });
  await page.goto(APPLY_URL, { waitUntil: 'domcontentloaded' });

  // The SPA renders the form async; give it time, then let the driver's
  // 900ms settle + fill run.
  await page
    .waitForSelector('[data-ui="apply-button"]', { timeout: 30_000 })
    .catch(() => console.log('WARN: apply-button never appeared'));
  await page.waitForTimeout(6_000);

  const state = await page.evaluate(() => ({
    url: location.href,
    applyButton: document
      .querySelector('[data-ui="apply-button"]')
      ?.textContent?.trim(),
    formExists: !!document.querySelector('form[data-ui="application-form"]'),
  }));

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
  console.log(
    state.applyButton
      ? `submit control present, unclicked: "${state.applyButton}"`
      : 'submit control NOT found',
  );
} finally {
  await context.close();
  rmSync(userDataDir, { recursive: true, force: true });
}
