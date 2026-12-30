// Live apply-run driver (NOT a committed spec): launches a headed Chromium
// with the built chrome-mv3 extension, points it at the real API, fetches
// the run's fill-plan, seeds it as the active fill, and opens the apply
// page so the content-script driver fills the wizard. Direct-seed mode:
// bypasses aa:claim / the backend state machine - fill-report POSTs will
// 409 while the run sits outside `filling`, which is bookkeeping only.
// Never submits - the human invariant is enforced by the extension itself.
//
// Usage:
//   node apps/almost-apply/live-apply-run.mjs [runId]
// API key comes from VITE_API_KEY in apps/job-tracker/.env.local.
// Options: --api-base <url> (default https://career-hub-api-401o.onrender.com)
//          --timeout-min <n> (default 25)

import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EXTENSION_DIR = path.join(HERE, '.output', 'chrome-mv3');
const DEFAULT_API_BASE = 'https://career-hub-api-401o.onrender.com';
const POLL_MS = 10_000;

const args = process.argv.slice(2);
const runId = Number(args.find((a) => /^\d+$/.test(a)) ?? '3');
const apiBaseIdx = args.indexOf('--api-base');
const apiBaseUrl = apiBaseIdx >= 0 ? args[apiBaseIdx + 1] : DEFAULT_API_BASE;
const timeoutIdx = args.indexOf('--timeout-min');
const timeoutMs =
  (timeoutIdx >= 0 ? Number(args[timeoutIdx + 1]) : 25) * 60_000;

function resolveApiKey() {
  const envLocal = path.join(HERE, '..', 'job-tracker', '.env.local');
  const line = readFileSync(envLocal, 'utf8')
    .split(/\r?\n/)
    .find((l) => l.startsWith('VITE_API_KEY='));
  if (!line) throw new Error('no VITE_API_KEY in apps/job-tracker/.env.local');
  return line.slice('VITE_API_KEY='.length).trim().replace(/^"|"$/g, '');
}

const apiKey = resolveApiKey();
const headers = {
  Authorization: `Bearer ${apiKey}`,
  'Content-Type': 'application/json',
};

async function api(method, apiPath, body) {
  const res = await fetch(`${apiBaseUrl}${apiPath}`, {
    method,
    headers, // codeql[js/file-access-to-http] dev tool: sends the user's own API key from .env.local as Bearer auth to the configured career-hub API
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch (error) {
    log(`non-JSON body from ${method} ${apiPath}: ${String(error)}`);
  }
  if (!res.ok) {
    throw new Error(
      `${method} ${apiPath} -> ${res.status}: ${text.slice(0, 300)}`,
    );
  }
  return json;
}

const getPlan = () => api('GET', `/api/apply-runs/${runId}/fill-plan`);

function log(...parts) {
  console.log(`[${new Date().toISOString().slice(11, 19)}]`, ...parts);
}

// Mirrors hasLoginWall() in src/fill/navigation.ts closely enough for the
// orchestration loop: login path or a visible password input.
async function tabHasLoginWall(page) {
  try {
    return await page.evaluate(() => {
      if (/(?:^|[/.])(?:(?:sign|log)[-_]?in|entrar)/i.test(location.pathname))
        return true;
      const pw = document.querySelector('input[type="password"]');
      return pw !== null && pw.offsetParent !== null;
    });
  } catch {
    return false; // cross-origin / navigated away - not our problem
  }
}

const userDataDir = mkdtempSync(path.join(tmpdir(), 'aa-live-run-'));
const context = await chromium.launchPersistentContext(userDataDir, {
  channel: 'chromium',
  headless: false,
  args: [
    `--disable-extensions-except=${EXTENSION_DIR}`,
    `--load-extension=${EXTENSION_DIR}`,
  ],
});

const deadline = Date.now() + timeoutMs;
let applyTab = null;
let worker = null;
let loginNoted = false;
let reopenUntil = 0;
let lastProgress = '';

async function clearActiveFill(serviceWorker) {
  await serviceWorker
    .evaluate(() =>
      self.chrome.storage.session.remove('almostApply.activeFill'),
    )
    .catch((error) => log('could not clear active fill:', error));
}

try {
  worker = context.serviceWorkers()[0];
  if (!worker) worker = await context.waitForEvent('serviceworker');
  const extensionId = new URL(worker.url()).host;
  log('extension id:', extensionId);

  // Grant optional host access for the API origin via the options page.
  const optionsPage = await context.newPage();
  await optionsPage.goto(`chrome-extension://${extensionId}/options.html`);
  const granted = await optionsPage.evaluate(async (origin) => {
    return self.chrome.permissions.request({ origins: [`${origin}/*`] });
  }, new URL(apiBaseUrl).origin);
  log(`host permission for ${new URL(apiBaseUrl).origin}: ${granted}`);

  // Seed extension settings through the same storage the options page uses.
  await worker.evaluate(
    ({ base, key }) =>
      self.chrome.storage.local.set({
        'almostApply.settings': { apiBaseUrl: base, apiKey: key },
      }),
    { base: apiBaseUrl, key: apiKey },
  );
  log('settings seeded ->', apiBaseUrl);
  await optionsPage.close();

  // Direct-seed the active fill: the plan payload is all the content
  // script needs (applyUrl + canonical slots); run bookkeeping 409s are
  // expected and harmless while the run sits outside `filling`.
  const plan = await getPlan();
  log(`run ${runId} status=${plan.run.status} applyUrl=${plan.applyUrl}`);
  await worker.evaluate(
    ({ fill }) =>
      self.chrome.storage.session.set({ 'almostApply.activeFill': fill }),
    {
      fill: {
        runId,
        startedAt: new Date().toISOString(),
        plan,
      },
    },
  );
  log('activeFill seeded - opening apply page');

  applyTab = await context.newPage();
  applyTab.on('console', (m) => {
    if (m.type() === 'error') log('[page error]', m.text().slice(0, 200));
  });
  await applyTab.goto(plan.applyUrl, { waitUntil: 'domcontentloaded' });

  log(`watching fill on ${plan.applyUrl} (timeout ${timeoutMs / 60000}min)`);
  log('if Sólides asks for login, sign in on that tab - the driver retries');

  while (Date.now() < deadline) {
    const walled = await tabHasLoginWall(applyTab);
    if (walled) {
      if (!loginNoted) {
        loginNoted = true;
        log('login wall detected - sign in to Sólides in the browser window');
      }
    } else {
      if (loginNoted) {
        loginNoted = false;
        // After login the SPA may land elsewhere; give the wizard one
        // re-open so the content script re-runs the fill.
        reopenUntil = Date.now() + 60_000;
        log('login wall cleared - will re-open apply URL if needed');
      }
      if (
        Date.now() < reopenUntil &&
        !applyTab.isClosed() &&
        !applyTab.url().includes('curriculo')
      ) {
        log('re-opening apply URL after login:', applyTab.url());
        reopenUntil = 0;
        await applyTab.goto(plan.applyUrl, {
          waitUntil: 'domcontentloaded',
        });
      }
    }

    // Cheap progress signal: how many controls currently hold a value.
    const progress = await applyTab
      .evaluate(() => {
        const els = document.querySelectorAll(
          'input, textarea, select, [role="combobox"]',
        );
        let filled = 0;
        for (const el of els) {
          if (el.type === 'hidden') continue;
          const v = el.value ?? el.textContent ?? '';
          if (typeof v === 'string' && v.trim().length > 0) filled += 1;
        }
        return `${filled}/${els.length} controls have values @ ${location.pathname}`;
      })
      .catch((error) => {
        log('progress eval failed:', error);
        return 'tab not evaluable';
      });
    if (progress !== lastProgress) {
      lastProgress = progress;
      log('progress:', progress);
    }

    await new Promise((r) => setTimeout(r, POLL_MS));
  }

  if (Date.now() >= deadline)
    log('timeout reached - leaving browser state as-is');
  log('done. browser stays open; close it when finished.');
  // Keep the browser alive so the user can finish login / review / submit.
  await new Promise(() => {});
} finally {
  if (applyTab)
    await clearActiveFill(worker).catch((error) =>
      log('cleanup: could not clear active fill:', error),
    );
  // unreachable while the keep-alive promise pends; context closes on exit.
  void context;
  void userDataDir;
  void rmSync;
}

process.on('SIGINT', () => {
  log('interrupted - closing browser');
  void (async () => {
    if (worker)
      await clearActiveFill(worker).catch((error) =>
        log('cleanup: could not clear active fill:', error),
      );
    await context
      .close()
      .catch((error) => log('cleanup: close failed:', error));
    rmSync(userDataDir, { recursive: true, force: true });
    process.exit(0);
  })();
});
