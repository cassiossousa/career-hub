// Tests for scripts/pre-commit-check.mjs - run with
// `node --test scripts/pre-commit-check.spec.mjs`.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { extractFailedJobs } from '../orchestrators/auto-prioritize.mjs';
import { main, runLintStaged } from './pre-commit-check.mjs';

function tempLog(content = '') {
  const dir = mkdtempSync(path.join(tmpdir(), 'pre-commit-check-'));
  const logPath = path.join(dir, 'failed.log');
  writeFileSync(logPath, content);
  return logPath;
}

const okSpawn = () => {};
const failSpawn = () => {
  throw new Error('lint-staged failed');
};

test('runLintStaged reports success when the spawn does not throw', () => {
  const result = runLintStaged(okSpawn, tempLog());
  assert.equal(result.success, true);
  assert.deepEqual(result.failedJobs, []);
});

test('runLintStaged carries forward failed jobs recorded in the log', () => {
  const logPath = tempLog('FAIL oxlint\nFAIL prettier\n');
  const result = runLintStaged(failSpawn, logPath);
  assert.equal(result.success, false);
  assert.deepEqual(result.failedJobs, ['oxlint', 'prettier']);
});

test('runLintStaged returns no failed jobs when the log is empty', () => {
  const result = runLintStaged(failSpawn, tempLog());
  assert.equal(result.success, false);
  assert.deepEqual(result.failedJobs, []);
});

test('main returns 0 and clears the failed log on success', () => {
  const logPath = tempLog('FAIL oxlint\n');
  const code = main({ spawn: okSpawn, logPath });
  assert.equal(code, 0);
  assert.deepEqual(extractFailedJobs(logPath), []);
});

test('main returns 1 and records lint-staged when nothing failed before', () => {
  const logPath = tempLog();
  const code = main({ spawn: failSpawn, logPath });
  assert.equal(code, 1);
  assert.equal(readFileSync(logPath, 'utf8'), 'FAIL lint-staged');
});

test('main preserves previously failed job names on failure', () => {
  const logPath = tempLog('FAIL oxlint\n');
  const code = main({ spawn: failSpawn, logPath });
  assert.equal(code, 1);
  assert.equal(readFileSync(logPath, 'utf8'), 'FAIL oxlint');
});
