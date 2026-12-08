// Tests for scripts/job-tracker-api-source.mjs - run with
// `node --test scripts/job-tracker-api-source.spec.mjs`.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  appRoots,
  defaultApiRepoSource,
  parseContractSyncArgs,
  resolveContractSource,
} from './job-tracker-api-source.mjs';

const OPTS = {
  apiRelativePath: 'openapi.json',
  defaultSource: '/sibling/job-tracker-api/openapi.json',
};

const posix = (p) => p.replaceAll('\\', '/').replace(/\/$/, '');

test('parseContractSyncArgs defaults to a write sync', () => {
  assert.deepEqual(parseContractSyncArgs([]), {
    check: false,
    from: null,
    apiRepo: null,
  });
});

test('parseContractSyncArgs reads --check, --from, and --api-repo', () => {
  assert.deepEqual(
    parseContractSyncArgs([
      '--check',
      '--from',
      'spec.json',
      '--api-repo',
      '/repos/api',
    ]),
    { check: true, from: 'spec.json', apiRepo: '/repos/api' },
  );
});

test('parseContractSyncArgs rejects unknown arguments', () => {
  assert.throws(() => parseContractSyncArgs(['--bogus']), /Unknown argument/);
});

test('resolveContractSource prefers --from over everything', () => {
  const args = { from: 'explicit.json', apiRepo: '/repos/api' };
  assert.equal(resolveContractSource(args, OPTS), 'explicit.json');
});

test('resolveContractSource appends the contract path to a repo root', () => {
  const args = { apiRepo: '/repos/api' };
  assert.ok(
    posix(resolveContractSource(args, OPTS)).endsWith(
      '/repos/api/openapi.json',
    ),
  );
});

test('resolveContractSource accepts a direct .json path for --api-repo', () => {
  const args = { apiRepo: '/tmp/custom-spec.json' };
  assert.equal(resolveContractSource(args, OPTS), '/tmp/custom-spec.json');
});

test('resolveContractSource falls back to the sibling-checkout default', () => {
  assert.equal(resolveContractSource({}, OPTS), OPTS.defaultSource);
});

test('appRoots resolves app and monorepo roots from a scripts/ module', () => {
  const { appRoot, repoRoot } = appRoots(
    new URL('../apps/job-tracker/scripts/x.mjs', import.meta.url).href,
  );
  assert.ok(posix(appRoot).endsWith('apps/job-tracker'));
  assert.ok(posix(repoRoot).endsWith('career-hub'));
});

test('defaultApiRepoSource points at the sibling job-tracker-api checkout', () => {
  const source = defaultApiRepoSource('/repos/career-hub', 'openapi.json');
  assert.ok(source.includes('job-tracker-api'));
  assert.ok(source.endsWith('openapi.json'));
});
