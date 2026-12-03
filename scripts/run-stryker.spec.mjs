// Tests for scripts/run-stryker.mjs - run with
// `node --test scripts/run-stryker.spec.mjs`.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { ROOT } from './repo-root.mjs';
import { buildArgs, findStrykerCli } from './run-stryker.mjs';

const CORE_CONFIG = 'stryker.core.config.mjs';

test('findStrykerCli resolves the installed @stryker-mutator/core bin', () => {
  const cli = findStrykerCli(ROOT);
  assert.equal(existsSync(cli), true);
  assert.match(cli, /stryker\.js$/);
});

test('buildArgs produces run + config + mutate + flags + passthrough', () => {
  const args = buildArgs('src/**', CORE_CONFIG, true, [
    '--mutateTimeout',
    '5000',
  ]);
  assert.deepEqual(args.slice(2), [
    CORE_CONFIG,
    '--mutate',
    'src/**',
    '--ignoreStatic',
    '--mutateTimeout',
    '5000',
  ]);
});

test('buildArgs omits config and ignoreStatic when not requested', () => {
  const args = buildArgs('src/a.ts', undefined, false, []);
  assert.equal(args.includes(CORE_CONFIG), false);
  assert.equal(args.includes('--ignoreStatic'), false);
  assert.deepEqual(args.slice(2), ['--mutate', 'src/a.ts']);
});
