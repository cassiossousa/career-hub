// Tests for scripts/check-i18n-usage.mjs — run with
// `node --test scripts/check-i18n-usage.spec.mjs`.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(ROOT, 'scripts', 'check-i18n-usage.mjs');

function writeFixture(root, app, files) {
  const src = path.join(root, 'apps', app, 'src');
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(src, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
}

function makeRoot({ jobTrackerFiles, portfolioFiles }) {
  const root = mkdtempSync(path.join(tmpdir(), 'i18n-usage-'));
  writeFixture(root, 'job-tracker', {
    'i18n/locales/en.ts': `const en = {
  common: { save: 'Save', cancel: 'Cancel' },
  jobs: { levels: { junior: 'Junior', senior: 'Senior' } },
};
export default en;
`,
    ...jobTrackerFiles,
  });
  writeFixture(root, 'professional-portfolio', {
    'i18n/locales/en.ts': `const en = {
  home: { title: 'Home' },
};
export default en;
`,
    ...portfolioFiles,
  });
  return root;
}

function runGate(root) {
  return spawnSync(process.execPath, [SCRIPT, '--root', root], {
    encoding: 'utf8',
  });
}

const PORTFOLIO_HOME = {
  'Home.tsx': `export function Home({ messages }) {
  return <h1>{messages.home.title}</h1>;
}
`,
};

test('pass: keys read via messages.* member access', () => {
  const root = makeRoot({
    jobTrackerFiles: {
      'App.tsx': `export function App({ messages }) {
  return <div>{messages.common.save}{messages.common.cancel}{messages.jobs.levels.junior}{messages.jobs.levels.senior}</div>;
}
`,
    },
    portfolioFiles: PORTFOLIO_HOME,
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
});

test('falsification: an unread key fails the gate and is named', () => {
  const root = makeRoot({
    jobTrackerFiles: {
      'App.tsx': `export function App({ messages }) {
  return <div>{messages.common.save}</div>;
}
`,
      // Fixture dictionary gains an unused leaf via a second locale file? No —
      // leaves come from en.ts; inject the dead key there instead.
    },
    portfolioFiles: PORTFOLIO_HOME,
  });
  // Add a dead key to the fixture dictionary.
  const enPath = path.join(
    root,
    'apps',
    'job-tracker',
    'src',
    'i18n',
    'locales',
    'en.ts',
  );
  writeFileSync(
    enPath,
    `const en = {
  common: { save: 'Save', deadKey: 'Never read' },
};
export default en;
`,
  );
  const result = runGate(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /common\.deadKey/);
});

test('aliases, dynamic Record indexing, and method calls count as usage', () => {
  const root = makeRoot({
    jobTrackerFiles: {
      'App.tsx': `export function App({ messages, level }) {
  const t = messages.jobs.levels;
  const label = messages.common.save.replace('{x}', 'y');
  return <div>{t[level]}{label}{messages.common.cancel}</div>;
}
`,
    },
    portfolioFiles: PORTFOLIO_HOME,
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
});
