// Tests for scripts/check-workspace-install.mjs - run with
// `node --test scripts/check-workspace-install.spec.mjs`.
// The integration path installs and builds in a temporary copy; this spec
// checks invalid workspace input without network access.
import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { runWorkspaceInstallCheck } from './check-workspace-install.mjs';
import { runRepoScript } from './spec-helpers.mjs';

function createWorkspaceFiles(root) {
  const app = path.join(root, 'apps', 'sample-app');
  writeFileSync(path.join(root, 'package.json'), '{}');
  writeFileSync(path.join(root, 'package-lock.json'), '{}');
  mkdirSync(app, { recursive: true });
  writeFileSync(path.join(app, 'package.json'), '{}');
  mkdirSync(path.join(app, 'node_modules', 'dep'), { recursive: true });
  mkdirSync(path.join(app, 'dist'), { recursive: true });
  mkdirSync(path.join(app, '.vercel', 'output'), { recursive: true });
  writeFileSync(path.join(app, 'node_modules', 'dep', 'index.js'), '');
  writeFileSync(path.join(app, 'dist', 'bundle.js'), '');
  writeFileSync(path.join(app, '.vercel', 'output', 'config.json'), '{}');
  mkdirSync(path.join(root, 'packages', 'ui', 'dist'), { recursive: true });
  mkdirSync(path.join(root, 'packages', 'ui', 'node_modules', 'dep'), {
    recursive: true,
  });
  writeFileSync(path.join(root, 'packages', 'ui', 'package.json'), '{}');
  writeFileSync(path.join(root, 'packages', 'ui', 'dist', 'index.js'), '');
  writeFileSync(
    path.join(root, 'packages', 'ui', 'node_modules', 'dep', 'index.js'),
    '',
  );
  mkdirSync(path.join(root, 'content'), { recursive: true });
  writeFileSync(path.join(root, 'content', 'page.mdx'), 'content');
}

function inspectWorkspaceCopy(tmp) {
  return {
    package: existsSync(path.join(tmp, 'package.json')),
    lock: existsSync(path.join(tmp, 'package-lock.json')),
    app: existsSync(path.join(tmp, 'apps', 'sample-app', 'package.json')),
    appModules: existsSync(
      path.join(tmp, 'apps', 'sample-app', 'node_modules'),
    ),
    appBuild: existsSync(
      path.join(tmp, 'apps', 'sample-app', 'dist', 'bundle.js'),
    ),
    vercelOutput: existsSync(
      path.join(tmp, 'apps', 'sample-app', '.vercel', 'output', 'config.json'),
    ),
    packageModules: existsSync(
      path.join(tmp, 'packages', 'ui', 'node_modules'),
    ),
    packageBuild: existsSync(
      path.join(tmp, 'packages', 'ui', 'dist', 'index.js'),
    ),
    content: existsSync(path.join(tmp, 'content', 'page.mdx')),
  };
}

test('falsification: unknown app workspace exits 1 before npm runs', () => {
  const result = runRepoScript('scripts/check-workspace-install.mjs', [
    'definitely-not-an-app',
  ]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Unknown app workspace: definitely-not-an-app/);
});

test('copies workspace sources and excludes generated install outputs', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'workspace-install-fixture-'));
  try {
    createWorkspaceFiles(root);

    let copied;
    await runWorkspaceInstallCheck({
      root,
      app: 'sample-app',
      tempDirectory: root,
      executePipeline: async (jobs, { onStart, onDone }) => {
        const tmp = jobs[0].cwd;
        copied = { tmp, ...inspectWorkspaceCopy(tmp) };
        onStart(jobs[0]);
        onDone({ job: jobs[0], code: 0, ms: 1, tail: '' });
      },
    });

    const { tmp: tempCopy, ...copiedFiles } = copied;
    assert.deepEqual(copiedFiles, {
      package: true,
      lock: true,
      app: true,
      appModules: false,
      appBuild: false,
      vercelOutput: false,
      packageModules: false,
      packageBuild: false,
      content: true,
    });
    assert.equal(existsSync(tempCopy), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
