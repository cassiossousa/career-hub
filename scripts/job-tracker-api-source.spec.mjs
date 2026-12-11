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

const SPEC_FILE = 'openapi.json';
const REPO_ROOT_ARG = '/repos/api';

const OPTS = {
  apiRelativePath: SPEC_FILE,
  defaultSource: `/sibling/job-tracker-api/${SPEC_FILE}`,
};

const posix = (p) => p.replaceAll('\\', '/').replace(/\/$/, '');

test('parseContractSyncArgs defaults to a write sync', () => {
  assert.deepEqual(parseContractSyncArgs([]), {
    check: false,
    from: null,
    apiRepo: null,
    appRoot: null,
  });
});

test('parseContractSyncArgs reads --check, --from, and --api-repo', () => {
  assert.deepEqual(
    parseContractSyncArgs([
      '--check',
      '--from',
      'spec.json',
      '--api-repo',
      REPO_ROOT_ARG,
    ]),
    {
      check: true,
      from: 'spec.json',
      apiRepo: REPO_ROOT_ARG,
      appRoot: null,
    },
  );
});

test('parseContractSyncArgs reads --app-root in both flag forms', () => {
  assert.equal(
    parseContractSyncArgs(['--app-root', 'fixture']).appRoot,
    'fixture',
  );
  assert.equal(
    parseContractSyncArgs(['--app-root=fixture']).appRoot,
    'fixture',
  );
});

test('parseContractSyncArgs rejects unknown arguments', () => {
  assert.throws(() => parseContractSyncArgs(['--bogus']), /Unknown argument/);
});

test('resolveContractSource prefers --from over everything', () => {
  const args = { from: 'explicit.json', apiRepo: REPO_ROOT_ARG };
  assert.equal(resolveContractSource(args, OPTS), 'explicit.json');
});

test('resolveContractSource appends the contract path to a repo root', () => {
  const args = { apiRepo: REPO_ROOT_ARG };
  assert.ok(
    posix(resolveContractSource(args, OPTS)).endsWith(
      `${REPO_ROOT_ARG}/${SPEC_FILE}`,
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
  // repoRoot is the monorepo root - two levels above the app dir. Assert the
  // structural relationship, not the checkout's directory name (worktrees
  // may be named anything).
  assert.equal(
    posix(repoRoot),
    posix(appRoot).slice(0, -'/apps/job-tracker'.length),
  );
});

test('defaultApiRepoSource points at the sibling job-tracker-api checkout', () => {
  const source = defaultApiRepoSource('/repos/career-hub', SPEC_FILE);
  assert.ok(source.includes('job-tracker-api'));
  assert.ok(source.endsWith(SPEC_FILE));
});
