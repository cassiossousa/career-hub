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

const SAMPLE_APP_PATH = path.join('apps', 'sample-app');
const UI_PACKAGE_PATH = path.join('packages', 'ui');
const ESLINT_PACKAGE_PATH = 'eslint';
const CONFIG_DIR = 'config';
const PACKAGE_MANIFEST = 'package.json';
const PACKAGE_LOCK = 'package-lock.json';
const TSCONFIG_BASE = 'tsconfig.base.json';
const TSCONFIG = 'tsconfig.json';

function createWorkspaceFiles(root) {
  const app = path.join(root, SAMPLE_APP_PATH);
  writeFileSync(path.join(root, PACKAGE_MANIFEST), '{}');
  writeFileSync(path.join(root, PACKAGE_LOCK), '{}');
  writeFileSync(path.join(root, TSCONFIG_BASE), '{}');
  writeFileSync(path.join(root, TSCONFIG), '{}');
  mkdirSync(path.join(root, CONFIG_DIR), { recursive: true });
  writeFileSync(path.join(root, CONFIG_DIR, 'playwright.base.ts'), '');
  mkdirSync(app, { recursive: true });
  writeFileSync(path.join(app, PACKAGE_MANIFEST), '{}');
  mkdirSync(path.join(app, 'node_modules', 'dep'), { recursive: true });
  mkdirSync(path.join(app, 'dist'), { recursive: true });
  mkdirSync(path.join(app, '.vercel', 'output'), { recursive: true });
  writeFileSync(path.join(app, 'node_modules', 'dep', 'index.js'), '');
  writeFileSync(path.join(app, 'dist', 'bundle.js'), '');
  writeFileSync(path.join(app, '.vercel', 'output', 'config.json'), '{}');
  mkdirSync(path.join(root, UI_PACKAGE_PATH, 'dist'), { recursive: true });
  mkdirSync(path.join(root, UI_PACKAGE_PATH, 'node_modules', 'dep'), {
    recursive: true,
  });
  writeFileSync(path.join(root, UI_PACKAGE_PATH, PACKAGE_MANIFEST), '{}');
  writeFileSync(path.join(root, UI_PACKAGE_PATH, 'dist', 'index.js'), '');
  writeFileSync(
    path.join(root, UI_PACKAGE_PATH, 'node_modules', 'dep', 'index.js'),
    '',
  );
  mkdirSync(path.join(root, ESLINT_PACKAGE_PATH, 'dist'), { recursive: true });
  mkdirSync(path.join(root, ESLINT_PACKAGE_PATH, 'node_modules', 'dep'), {
    recursive: true,
  });
  writeFileSync(path.join(root, ESLINT_PACKAGE_PATH, PACKAGE_MANIFEST), '{}');
  writeFileSync(path.join(root, ESLINT_PACKAGE_PATH, 'dist', 'index.js'), '');
  writeFileSync(
    path.join(root, ESLINT_PACKAGE_PATH, 'node_modules', 'dep', 'index.js'),
    '',
  );
  mkdirSync(path.join(root, 'content'), { recursive: true });
  writeFileSync(path.join(root, 'content', 'page.mdx'), 'content');
}

function inspectWorkspaceCopy(tmp) {
  return {
    package: existsSync(path.join(tmp, PACKAGE_MANIFEST)),
    lock: existsSync(path.join(tmp, PACKAGE_LOCK)),
    tsconfigBase: existsSync(path.join(tmp, TSCONFIG_BASE)),
    tsconfig: existsSync(path.join(tmp, TSCONFIG)),
    config: existsSync(path.join(tmp, CONFIG_DIR, 'playwright.base.ts')),
    app: existsSync(path.join(tmp, SAMPLE_APP_PATH, PACKAGE_MANIFEST)),
    appModules: existsSync(path.join(tmp, SAMPLE_APP_PATH, 'node_modules')),
    appBuild: existsSync(path.join(tmp, SAMPLE_APP_PATH, 'dist', 'bundle.js')),
    vercelOutput: existsSync(
      path.join(tmp, SAMPLE_APP_PATH, '.vercel', 'output', 'config.json'),
    ),
    packageModules: existsSync(path.join(tmp, UI_PACKAGE_PATH, 'node_modules')),
    packageBuild: existsSync(
      path.join(tmp, UI_PACKAGE_PATH, 'dist', 'index.js'),
    ),
    eslintPackage: existsSync(
      path.join(tmp, ESLINT_PACKAGE_PATH, PACKAGE_MANIFEST),
    ),
    eslintModules: existsSync(
      path.join(tmp, ESLINT_PACKAGE_PATH, 'node_modules'),
    ),
    eslintBuild: existsSync(
      path.join(tmp, ESLINT_PACKAGE_PATH, 'dist', 'index.js'),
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
      tsconfigBase: true,
      tsconfig: true,
      config: true,
      app: true,
      appModules: false,
      appBuild: false,
      vercelOutput: false,
      packageModules: false,
      packageBuild: false,
      eslintPackage: true,
      eslintModules: false,
      eslintBuild: false,
      content: true,
    });
    assert.equal(existsSync(tempCopy), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
