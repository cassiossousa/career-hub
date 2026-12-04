// Tests for scripts/verify-all.mjs - run with
// `node --test scripts/verify-all.spec.mjs`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  forwardedScriptFlags,
  liveProgress,
  npmScriptArgs,
  parseArgs,
  stepLabel,
  VERIFY_ALL_STEPS,
  VERIFY_PUSH_STEPS,
  VERIFY_SUITES,
} from './verify-all.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const pkgScripts = JSON.parse(
  readFileSync(path.join(ROOT, 'package.json'), 'utf8'),
).scripts;

test('every suite step names a real package.json script', () => {
  // Drift falsification: if a step is renamed/removed in package.json this
  // fails - the runner would otherwise spawn `npm run <missing>` forever.
  for (const steps of Object.values(VERIFY_SUITES)) {
    const missing = steps.filter((s) => !(s.name in pkgScripts));
    assert.deepEqual(missing, []);
  }
});

test('verify:* npm scripts delegate to the runner', () => {
  assert.match(pkgScripts['verify:all'], /verify-all\.mjs/);
  assert.match(pkgScripts['verify:push'], /verify-all\.mjs --suite push/);
});

test('parseArgs defaults to fail-fast, suite all, and accepts flags', () => {
  assert.deepEqual(parseArgs([]), { keepGoing: false, suite: 'all' });
  assert.deepEqual(parseArgs(['--keep-going']), {
    keepGoing: true,
    suite: 'all',
  });
  assert.deepEqual(parseArgs(['--suite', 'push', '--keep-going']), {
    keepGoing: true,
    suite: 'push',
  });
  assert.deepEqual(parseArgs(['--keep-going', '--parallel']), {
    keepGoing: true,
    suite: 'all',
    parallel: true,
  });
  assert.deepEqual(parseArgs(['--parallel']), {
    keepGoing: false,
    suite: 'all',
    parallel: true,
  });
});

test('parseArgs rejects unknown arguments and suites', () => {
  assert.match(parseArgs(['--bogus']).error, /unknown argument/);
  assert.match(parseArgs(['--suite', 'bogus']).error, /unknown suite/);
  assert.match(parseArgs(['--suite']).error, /unknown suite/);
});

test('parallel flags cascade only to scripts that implement nested fan-out', () => {
  assert.deepEqual(
    npmScriptArgs(
      { name: 'check:fast', args: [] },
      { keepGoing: true, parallel: true },
    ),
    ['run', 'check:fast', '--', '--keep-going', '--parallel'],
  );
  assert.deepEqual(
    npmScriptArgs(
      { name: 'test:cov', args: ['--workspace', '@career-hub/ui'] },
      { keepGoing: true, parallel: true },
    ),
    ['run', 'test:cov', '--workspace', '@career-hub/ui'],
  );
  assert.deepEqual(
    forwardedScriptFlags(
      { name: 'check:fast', args: [] },
      { keepGoing: true, parallel: true },
    ),
    ['--keep-going', '--parallel'],
  );
  assert.deepEqual(
    forwardedScriptFlags(
      { name: 'test:cov', args: ['--workspace', '@career-hub/ui'] },
      { keepGoing: true, parallel: true },
    ),
    [],
  );
  assert.deepEqual(
    forwardedScriptFlags(
      { name: 'lint', args: [] },
      { keepGoing: true, parallel: true },
    ),
    [],
  );
});

test('push suite is the verify:push step set', () => {
  assert.equal(VERIFY_SUITES.push, VERIFY_PUSH_STEPS);
  assert.ok(VERIFY_PUSH_STEPS.length < VERIFY_ALL_STEPS.length);
  assert.ok(
    VERIFY_PUSH_STEPS.every((s) =>
      VERIFY_ALL_STEPS.some((a) => a.name === s.name),
    ),
  );
});

test('parallel suite marks output-consuming steps with prerequisites', () => {
  const build = VERIFY_ALL_STEPS.find((step) => step.name === 'build');
  const bundle = VERIFY_ALL_STEPS.find((step) => step.name === 'check:bundle');
  const coverage = VERIFY_ALL_STEPS.find(
    (step) => step.name === 'check:diff-coverage',
  );
  assert.deepEqual(bundle.dependsOn, [build.id]);
  const coverageInputs = VERIFY_ALL_STEPS.filter(
    (step) => step.name === 'test:scripts' || step.name === 'test:cov',
  ).map((step) => step.id);
  assert.deepEqual(coverage.dependsOn, coverageInputs);
});

test('stepLabel renders the npm invocation', () => {
  assert.equal(stepLabel({ name: 'lint', args: [] }), 'npm run lint');
  assert.equal(
    stepLabel({ name: 'test:cov', args: ['--workspace', '@career-hub/ui'] }),
    'npm run test:cov --workspace @career-hub/ui',
  );
});

test('liveProgress renders completed steps as they finish', () => {
  const output = [];
  const originalLog = console.log;
  console.log = (line) => output.push(line);
  try {
    liveProgress().onDone({
      step: { name: 'lint', args: [] },
      code: 0,
      ms: 1,
      tail: '',
    });
  } finally {
    console.log = originalLog;
  }
  assert.match(output.join('\n'), /ok +npm run lint \(1ms\)/);
});
