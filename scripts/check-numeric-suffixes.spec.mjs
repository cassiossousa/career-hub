// Tests for scripts/check-numeric-suffixes.mjs - run with
// `node --test scripts/check-numeric-suffixes.spec.mjs`. The gate shells out
// to `git ls-files`, so end-to-end cases build throwaway git repos; pure
// helpers are tested directly.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  findViolations,
  hasNumericSuffix,
  isAllowlisted,
  parseAllowlist,
} from './check-numeric-suffixes.mjs';
import { runScript, withGitRepo } from './spec-helpers.mjs';

const SCRIPT = 'scripts/check-numeric-suffixes.mjs';
const REPO_PREFIX = 'numeric-suffix-';

test('hasNumericSuffix: trailing digits on any dot-part', () => {
  assert.equal(hasNumericSuffix('jobsBatch1'), true);
  assert.equal(hasNumericSuffix('hooks.v1.json'), true);
  assert.equal(hasNumericSuffix('foo1.spec.ts'), true);
  assert.equal(hasNumericSuffix('data.2024'), true);
});

test('hasNumericSuffix: semantic and mid-name digits pass', () => {
  assert.equal(hasNumericSuffix('jobsCore'), false);
  assert.equal(hasNumericSuffix('i18n'), false);
  assert.equal(hasNumericSuffix('utf8x'), false);
  assert.equal(hasNumericSuffix('.gitignore'), false);
});

test('allowlist: exact path and dir prefix', () => {
  const allow = parseAllowlist('.devin/hooks.v1.json\n.agents/hills/\n');
  assert.equal(isAllowlisted('.devin/hooks.v1.json', allow), true);
  assert.equal(
    isAllowlisted('.agents/hills/loops/2026-01-01-loop-1.md', allow),
    true,
  );
  assert.equal(isAllowlisted('src/foo1.ts', allow), false);
});

test('findViolations: flags numeric suffix in any path segment', () => {
  const allow = parseAllowlist('');
  const violations = findViolations(
    [
      'src/jobsBatch1.ts',
      'src/v2/api.ts',
      'src/i18n/messages.ts',
      'src/core.ts',
    ],
    allow,
  );
  assert.deepEqual(violations, ['src/jobsBatch1.ts', 'src/v2/api.ts']);
});

test('pass: tracked files with semantic names', () => {
  withGitRepo(
    REPO_PREFIX,
    { 'src/core.ts': 'x\n', 'README.md': 'x\n' },
    (dir) => {
      const result = runScript(dir, SCRIPT);
      assert.equal(result.status, 0, result.stderr);
      assert.match(result.stdout, /Numeric-suffix check OK/);
    },
  );
});

test('falsification: numeric-suffix filename fails the gate', () => {
  withGitRepo(REPO_PREFIX, { 'src/jobsBatch1.ts': 'x\n' }, (dir) => {
    const result = runScript(dir, SCRIPT);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Numeric-suffix filenames are not allowed/);
    assert.match(result.stderr, /src\/jobsBatch1\.ts/);
  });
});

test('pass: allowlist file exempts exact paths and prefixes', () => {
  withGitRepo(
    REPO_PREFIX,
    {
      'scripts/numeric-suffixes-allowlist.txt':
        '.agents/hills/\n.devin/hooks.v1.json\n',
      '.agents/hills/baseline-2026-01-01.md': 'x\n',
      '.devin/hooks.v1.json': '{}\n',
      'src/core.ts': 'x\n',
    },
    (dir) => {
      const result = runScript(dir, SCRIPT);
      assert.equal(result.status, 0, result.stderr);
    },
  );
});

test('falsification: allowlist does not exempt other numeric names', () => {
  withGitRepo(
    REPO_PREFIX,
    {
      'scripts/numeric-suffixes-allowlist.txt': '.agents/hills/\n',
      'src/data2.ts': 'x\n',
    },
    (dir) => {
      const result = runScript(dir, SCRIPT);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /src\/data2\.ts/);
    },
  );
});

test('pass: untracked files are not checked', () => {
  withGitRepo(REPO_PREFIX, { 'src/core.ts': 'x\n' }, (dir) => {
    const result = runScript(dir, SCRIPT);
    assert.equal(result.status, 0, result.stderr);
  });
});
