// Tests for scripts/i18n/check-translation-usage.mjs - run with
// `node --test scripts/i18n/check-translation-usage.spec.mjs`.
import assert from 'node:assert/strict';
import test from 'node:test';
import { makeTmpRoot, runScript, writeTree } from '../spec-helpers.mjs';

const SCRIPT = 'scripts/i18n/check-translation-usage.mjs';

function writeFixture(root, app, files) {
  writeTree(
    root,
    Object.fromEntries(
      Object.entries(files).map(([name, content]) => [
        `apps/${app}/src/${name}`,
        content,
      ]),
    ),
  );
}

function makeRoot({ jobTrackerFiles, portfolioFiles }) {
  const root = makeTmpRoot('i18n-usage-');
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
  return runScript(root, SCRIPT);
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
      // Fixture dictionary gains an unused leaf via a second locale file? No -
      // leaves come from en.ts; inject the dead key there instead.
    },
    portfolioFiles: PORTFOLIO_HOME,
  });
  // Add a dead key to the fixture dictionary.
  writeTree(root, {
    'apps/job-tracker/src/i18n/locales/en.ts': `const en = {
  common: { save: 'Save', deadKey: 'Never read' },
};
export default en;
`,
  });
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

test('destructured dictionary members count as usage of their leaf', () => {
  const root = makeRoot({
    jobTrackerFiles: {
      'App.tsx': `export function App({ messages }) {
  const { save, cancel } = messages.common;
  const junior = messages.jobs.levels.junior;
  const senior = messages.jobs.levels.senior;
  return <div>{save}{cancel}{junior}{senior}</div>;
}
`,
    },
    portfolioFiles: PORTFOLIO_HOME,
  });
  const result = runGate(root);
  assert.equal(result.status, 0, result.stderr);
});
