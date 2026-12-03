// Tests for scripts/audit-bundle-budget.mjs - run with
// `node --test scripts/audit-bundle-budget.spec.mjs`.
// The script accepts `--root=<dir>` so fixtures live in a tmp tree with a
// synthetic dist/assets payload.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { ROOT } from './repo-root.mjs';
import { makeTmpRoot } from './spec-helpers.mjs';

const SCRIPT = path.join(ROOT, 'scripts', 'audit-bundle-budget.mjs');

// ~8 kB of incompressible payload -> >5 kB gzipped, enough to trip the
// baseline-growth delta deterministically.
const BIG_JS = randomBytes(8192).toString('base64');
const SMALL_JS = 'console.log(1);\n';

function fixtureApp(files = { 'index.js': SMALL_JS }) {
  const entries = {};
  for (const [name, content] of Object.entries(files)) {
    entries[`apps/demo/dist/assets/${name}`] = content;
  }
  return makeTmpRoot('bundle-budget-', entries);
}

function runAudit(root, app = 'apps/demo', extraArgs = []) {
  return spawnSync(
    process.execPath,
    [SCRIPT, `--root=${root}`, app, ...extraArgs],
    { encoding: 'utf8' },
  );
}

test('pass: assets within budget and no baseline recorded', () => {
  const root = fixtureApp({
    'index.js': SMALL_JS,
    'app.css': 'a{}\n',
  });
  const result = runAudit(root);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /JS bundle: .*\(limit 150 kB\) - OK/);
  assert.match(result.stdout, /no \.bundle-baseline\.json/);
});

test('falsification: JS over the --js-limit-kb budget fails', () => {
  const root = fixtureApp({ 'index.js': BIG_JS });
  const result = runAudit(root, 'apps/demo', ['--js-limit-kb', '1']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /BUDGET EXCEEDED: apps\/demo JS bundle/);
});

test('falsification: growth over 5 kB vs baseline fails', () => {
  const root = fixtureApp({ 'index.js': BIG_JS });
  writeFileSync(
    path.join(root, 'apps', 'demo', '.bundle-baseline.json'),
    JSON.stringify({ jsGzipBytes: 0, cssGzipBytes: 0 }),
    'utf8',
  );
  const result = runAudit(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /BUNDLE GREW: apps\/demo JS gzip/);
});

test('--update-baseline records totals and exits 0', () => {
  const root = fixtureApp({ 'index.js': SMALL_JS });
  const result = runAudit(root, 'apps/demo', ['--update-baseline']);
  assert.equal(result.status, 0, result.stderr);
  const baselineFile = path.join(root, 'apps', 'demo', '.bundle-baseline.json');
  assert.equal(existsSync(baselineFile), true);
  const baseline = JSON.parse(readFileSync(baselineFile, 'utf8'));
  assert.equal(typeof baseline.jsGzipBytes, 'number');
  assert.equal(typeof baseline.cssGzipBytes, 'number');
});

test('falsification: missing dist/assets exits before measuring', () => {
  const root = makeTmpRoot('bundle-budget-empty-', {
    'apps/demo/package.json': '{}\n',
  });
  const result = runAudit(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /dist\/assets not found/);
});
