import assert from 'node:assert/strict';
import test from 'node:test';
import { npmJob, toolJob } from './script-plan-definitions.mjs';

test('npmJob supports direct invocation without npm_execpath', () => {
  const job = npmJob('check', 'repo', 'career-hub', '');
  const executable = process.platform === 'win32' ? 'npm.cmd' : 'npm';

  assert.deepEqual(job.argv, [
    executable,
    'run',
    'check',
    '--workspace',
    'career-hub',
  ]);
  assert.equal(job.shell, process.platform === 'win32');
});

test('toolJob reports a missing node_modules entrypoint', () => {
  assert.throws(
    () =>
      toolJob('missing tool', 'repo', ['missing-package', 'missing-bin'], []),
    /Missing tool entrypoint for missing tool/,
  );
});
