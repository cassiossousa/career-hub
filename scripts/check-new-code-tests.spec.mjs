// Tests for scripts/check-new-code-tests.mjs - run with
// `node --test scripts/check-new-code-tests.spec.mjs` (or npm run test:scripts).
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import {
  coveringTests,
  expectedTestsFor,
  fileHasRealAssertion,
  isPureReexportBarrel,
  isTargetFile,
  workspaceSourceRoot,
} from './check-new-code-tests.mjs';
import { makeTmpRoot, runScript, writeTree } from './spec-helpers.mjs';

const SCRIPT = 'scripts/check-new-code-tests.mjs';

function git(root, args) {
  execFileSync('git', args, { cwd: root, stdio: 'ignore' });
}

function commitAll(root, message) {
  git(root, ['add', '-A']);
  git(root, [
    '-c',
    'user.email=gate@example.com',
    '-c',
    'user.name=gate',
    'commit',
    '-qm',
    message,
  ]);
}

// Repo where origin/main points at v1 and HEAD holds v2, so
// `origin/main...HEAD` sees exactly the v2 files. Extra uncommitted writes
// afterwards exercise the working-tree half of the changed set.
function makeRepo(v1Files, v2Files = {}) {
  const root = makeTmpRoot('new-code-tests-', v1Files);
  git(root, ['init', '-qb', 'main']);
  commitAll(root, 'v1');
  git(root, ['update-ref', 'refs/remotes/origin/main', 'HEAD']);
  writeTree(root, v2Files);
  commitAll(root, 'v2');
  return root;
}

const REAL_SPEC =
  "import { test } from 'node:test';\n" +
  "import assert from 'node:assert/strict';\n" +
  "test('works', () => {\n" +
  '  assert.equal(1, 1);\n' +
  '});\n';

const STUB_SPEC =
  "import { test } from 'node:test';\n" +
  "test('works', () => {\n" +
  '  // no assertion here\n' +
  '});\n';

test('src target maps to sibling and same-stem specs in its workspace', () => {
  const target = 'apps/job-tracker/src/features/jobs/jobCard.tsx';
  const changed = new Set([
    target,
    'apps/job-tracker/src/features/jobs/jobCard.spec.tsx',
    'apps/job-tracker/src/other/unrelated.spec.ts',
    'packages/ui/components/jobCard.spec.ts',
  ]);
  assert.deepEqual(coveringTests(target, changed), [
    'apps/job-tracker/src/features/jobs/jobCard.spec.tsx',
  ]);
});

test('src mapping falls back to same-stem spec anywhere in the src tree', () => {
  const target = 'apps/job-tracker/src/services/api/jobs.ts';
  const changed = new Set([target, 'apps/job-tracker/src/mocks/jobs.spec.ts']);
  assert.deepEqual(coveringTests(target, changed), [
    'apps/job-tracker/src/mocks/jobs.spec.ts',
  ]);
});

test('src mapping ignores other stems, workspaces, and non-test files', () => {
  const target = 'apps/job-tracker/src/services/api/jobs.ts';
  const changed = new Set([
    target,
    'apps/job-tracker/src/services/api/jobsHelper.spec.ts',
    'apps/job-tracker/src/services/api/jobs.test.ts.snap',
    'packages/ui/jobs.spec.ts',
    'apps/job-tracker/e2e/jobs.spec.ts',
    'apps/job-tracker/src/services/api/jobs.ts',
  ]);
  assert.deepEqual(coveringTests(target, changed), []);
});

test('packages scope to the package root, not a src/ dir', () => {
  const target = 'packages/ui/components/Button.tsx';
  assert.equal(workspaceSourceRoot(target), 'packages/ui/');
  const changed = new Set([target, 'packages/ui/components/Button.spec.tsx']);
  assert.deepEqual(coveringTests(target, changed), [
    'packages/ui/components/Button.spec.tsx',
  ]);
});

test('scripts map to <name>.spec.mjs by convention', () => {
  const target = 'scripts/check-foo.mjs';
  const changed = new Set([target, 'scripts/check-foo.spec.mjs']);
  assert.deepEqual(coveringTests(target, changed), [
    'scripts/check-foo.spec.mjs',
  ]);
});

test('scripts fall back to any top-level spec containing the name', () => {
  const target = 'scripts/check-foo.mjs';
  const changed = new Set([target, 'scripts/other-check-foo.spec.mjs']);
  assert.deepEqual(coveringTests(target, changed), [
    'scripts/other-check-foo.spec.mjs',
  ]);
  const nested = new Set([target, 'scripts/sub/check-foo.spec.mjs']);
  assert.deepEqual(coveringTests(target, nested), []);
});

test('target classification: src, scripts, and exemptions', () => {
  const root = makeTmpRoot('nt-classify-', {
    'packages/demo/index.ts':
      "export { a } from './a';\nexport type { B } from './b';\n",
    'packages/demo/logic.ts': 'export const x = 1;\n',
  });
  assert.equal(isTargetFile('apps/x/src/foo/bar.ts', root), true);
  assert.equal(isTargetFile('apps/x/src/foo/bar.spec.ts', root), false);
  assert.equal(isTargetFile('apps/x/src/foo/bar.d.ts', root), false);
  assert.equal(isTargetFile('apps/x/e2e/foo.ts', root), false);
  assert.equal(isTargetFile('apps/x/src/vite.config.ts', root), false);
  assert.equal(isTargetFile('scripts/check-x.mjs', root), true);
  assert.equal(isTargetFile('scripts/check-x.spec.mjs', root), false);
  assert.equal(isTargetFile('packages/demo/logic.ts', root), true);
  // Pure re-export barrels are exempt; modules with real code are not.
  assert.equal(isTargetFile('packages/demo/index.ts', root), false);
  assert.equal(isPureReexportBarrel(`${root}/packages/demo/index.ts`), true);
  assert.equal(isPureReexportBarrel(`${root}/packages/demo/logic.ts`), false);
});

test('fileHasRealAssertion rejects stub specs and accepts real ones', () => {
  const root = makeTmpRoot('nt-assert-', {
    'real.spec.ts': REAL_SPEC,
    'stub.spec.ts': STUB_SPEC,
    'jest.spec.tsx':
      'test("renders", () => {\n' +
      '  expect(screen.getByText("hi")).toBeTruthy();\n' +
      '});\n',
    'describe-only.spec.ts':
      "describe('suite', () => {\n" +
      "  it('works', () => {\n" +
      '    assert.strictEqual(1, 1);\n' +
      '  });\n' +
      '});\n',
    'no-tests.ts': 'export const x = 1;\n',
  });
  assert.equal(fileHasRealAssertion(`${root}/real.spec.ts`), true);
  assert.equal(fileHasRealAssertion(`${root}/stub.spec.ts`), false);
  assert.equal(fileHasRealAssertion(`${root}/jest.spec.tsx`), true);
  assert.equal(fileHasRealAssertion(`${root}/describe-only.spec.ts`), true);
  assert.equal(fileHasRealAssertion(`${root}/no-tests.ts`), false);
});

test('gate passes when a committed src change lands with its spec', () => {
  const root = makeRepo(
    { 'apps/demo/src/index.ts': 'export const v1 = 1;\n' },
    {
      'apps/demo/src/feature/widget.ts': 'export const w = 1;\n',
      'apps/demo/src/feature/widget.spec.ts': REAL_SPEC,
    },
  );
  const result = runScript(root, SCRIPT);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /1 target file\(s\) covered/);
});

test('gate fails when a committed src change has no test', () => {
  const root = makeRepo(
    { 'apps/demo/src/index.ts': 'export const v1 = 1;\n' },
    { 'apps/demo/src/feature/widget.ts': 'export const w = 1;\n' },
  );
  const result = runScript(root, SCRIPT);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /FAIL: apps\/demo\/src\/feature\/widget\.ts/);
  assert.match(result.stderr, /expected:/);
});

test('gate rejects a stub spec that asserts nothing', () => {
  const root = makeRepo(
    { 'apps/demo/src/index.ts': 'export const v1 = 1;\n' },
    {
      'apps/demo/src/feature/widget.ts': 'export const w = 1;\n',
      'apps/demo/src/feature/widget.spec.ts': STUB_SPEC,
    },
  );
  const result = runScript(root, SCRIPT);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /widget\.ts has no covering test/);
});

test('gate enforces the scripts/<name>.spec.mjs convention', () => {
  const root = makeRepo(
    { 'scripts/existing.mjs': 'export const v1 = 1;\n' },
    { 'scripts/check-gate.mjs': 'export const g = 1;\n' },
  );
  const missing = runScript(root, SCRIPT);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /check-gate\.mjs/);

  writeTree(root, { 'scripts/check-gate.spec.mjs': REAL_SPEC });
  commitAll(root, 'add spec');
  // The spec commit is unpushed vs origin/main, so both files are in diff.
  const covered = runScript(root, SCRIPT);
  assert.equal(covered.status, 0, covered.stderr);
});

test('gate exempts pure re-export package barrels', () => {
  const root = makeRepo(
    { 'packages/demo/logic.ts': 'export const v1 = 1;\n' },
    {
      'packages/demo/index.ts':
        "export { x } from './logic';\nexport type { Y } from './types';\n",
    },
  );
  const result = runScript(root, SCRIPT);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /0 target file\(s\) covered/);
});

test('allowlist accepts a justified entry and fails on empty reason', () => {
  const files = {
    'apps/demo/src/feature/widget.ts': 'export const w = 1;\n',
  };
  const v1 = { 'apps/demo/src/index.ts': 'export const v1 = 1;\n' };
  const okRoot = makeRepo(v1, files);
  writeTree(okRoot, {
    '.regression-gate-allowlist.json': JSON.stringify([
      {
        path: 'apps/demo/src/feature/',
        reason: 'generated wrapper, logic tested upstream',
      },
    ]),
  });
  const ok = runScript(okRoot, SCRIPT);
  assert.equal(ok.status, 0, ok.stderr);

  const badRoot = makeRepo(v1, files);
  writeTree(badRoot, {
    '.regression-gate-allowlist.json': JSON.stringify([
      { path: 'apps/demo/src/feature/widget.ts', reason: '   ' },
    ]),
  });
  const bad = runScript(badRoot, SCRIPT);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /non-empty "path" and "reason"/);
});

test('stale allowlist entries warn but do not fail', () => {
  const root = makeRepo(
    { 'apps/demo/src/index.ts': 'export const v1 = 1;\n' },
    {
      'apps/demo/src/feature/widget.ts': 'export const w = 1;\n',
      'apps/demo/src/feature/widget.spec.ts': REAL_SPEC,
    },
  );
  writeTree(root, {
    '.regression-gate-allowlist.json': JSON.stringify([
      { path: 'scripts/long-gone.mjs', reason: 'historical entry' },
    ]),
  });
  const result = runScript(root, SCRIPT);
  assert.equal(result.status, 0, result.stderr);
});

test('gate skips cleanly when no base ref exists', () => {
  const root = makeTmpRoot('nt-nobase-', {
    'apps/demo/src/foo.ts': 'export const x = 1;\n',
  });
  const result = runScript(root, SCRIPT);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /no base ref/);
});

test('untracked files count toward the changed set', () => {
  const root = makeRepo({ 'apps/demo/src/index.ts': 'export const v1 = 1;\n' });
  writeTree(root, {
    'apps/demo/src/newThing.ts': 'export const n = 1;\n',
    'apps/demo/src/newThing.spec.ts': REAL_SPEC,
  });
  const result = runScript(root, SCRIPT);
  assert.equal(result.status, 0, result.stderr);

  const bare = makeRepo({ 'apps/demo/src/index.ts': 'export const v1 = 1;\n' });
  writeTree(bare, { 'apps/demo/src/lonely.ts': 'export const l = 1;\n' });
  const failing = runScript(bare, SCRIPT);
  assert.equal(failing.status, 1);
  assert.match(failing.stderr, /lonely\.ts/);
});

test('expectedTestsFor documents the mapping for FAIL output', () => {
  assert.deepEqual(expectedTestsFor('scripts/check-x.mjs'), [
    'scripts/check-x.spec.mjs',
    'or any top-level scripts/*.spec.mjs containing "check-x"',
  ]);
  const srcExpected = expectedTestsFor('apps/x/src/a/b.ts');
  assert.equal(srcExpected.length, 2);
  assert.match(srcExpected[0], /b\.test\.ts\(x\)\/\.spec\.ts\(x\)/);
});
