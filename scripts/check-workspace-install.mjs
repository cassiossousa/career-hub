// Simulates Vercel's workspace-scoped install + build for an app in a clean
// temp copy of the repo (no node_modules, no dist, no .git). Catches missing
// workspace deps like @career-hub/ui before they hit a deploy.
// Usage: node scripts/check-workspace-install.mjs [app-name]
import { cpSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LONG_RUNNING_JOB_TIMEOUT_MS } from '../orchestrators/script-orchestrator.mjs';
import { createLogger } from './logger.mjs';
import {
  formatJobResult,
  isMainModule,
  runPipeline,
} from './script-runner.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const log = createLogger('check-workspace-install');

export function createWorkspaceInstallJobs(tmp, app) {
  const common = {
    cwd: tmp,
    scope: `apps/${app}`,
    shell: true,
    streamOutput: true,
    timeoutMs: LONG_RUNNING_JOB_TIMEOUT_MS,
  };
  return [
    {
      ...common,
      name: 'workspace install',
      argv: [
        'npm',
        'install',
        '--workspace',
        app,
        '--include-workspace-root=false',
        '--no-audit',
        '--no-fund',
      ],
    },
    {
      ...common,
      name: 'workspace build',
      argv: ['npm', 'run', 'build', '--workspace', app],
    },
  ];
}

async function runWorkspaceInstall(tmp, app, executePipeline) {
  await executePipeline(createWorkspaceInstallJobs(tmp, app), {
    onStart: (job) => log.info(`Starting: ${job.scope} | ${job.name}`),
    onDone: (result) => log.info(formatJobResult(result)),
  });
}

function copyWorkspaceTree(root, tmp) {
  log.info('Copying workspace files', { target: tmp });
  cpSync(path.join(root, 'package.json'), path.join(tmp, 'package.json'));
  log.debug('Copied package.json');
  cpSync(
    path.join(root, 'package-lock.json'),
    path.join(tmp, 'package-lock.json'),
  );
  log.debug('Copied package-lock.json');
  cpSync(
    path.join(root, 'tsconfig.base.json'),
    path.join(tmp, 'tsconfig.base.json'),
  );
  log.debug('Copied tsconfig.base.json');
  cpSync(path.join(root, 'tsconfig.json'), path.join(tmp, 'tsconfig.json'));
  log.debug('Copied tsconfig.json');
  cpSync(path.join(root, 'config'), path.join(tmp, 'config'), {
    recursive: true,
  });
  log.debug('Copied config/');
  cpSync(path.join(root, 'apps'), path.join(tmp, 'apps'), {
    recursive: true,
    filter: (src) =>
      !src.includes('node_modules') &&
      !src.includes(`${path.sep}dist${path.sep}`) &&
      !src.includes(`${path.sep}.vercel${path.sep}`),
  });
  log.debug('Copied apps/');
  cpSync(path.join(root, 'packages'), path.join(tmp, 'packages'), {
    recursive: true,
    filter: (src) =>
      !src.includes('node_modules') &&
      !src.includes(`${path.sep}dist${path.sep}`),
  });
  log.debug('Copied packages/');
  const contentDir = path.join(root, 'content');
  if (existsSync(contentDir)) {
    cpSync(contentDir, path.join(tmp, 'content'), { recursive: true });
    log.debug('Copied content/');
  }
  log.info('Workspace tree copy complete');
}

function resolveWorkspaceInstallOptions({
  root = ROOT,
  app = process.argv[2] ?? 'job-tracker',
  tempDirectory = tmpdir(),
  executePipeline = runPipeline,
}) {
  return { root, app, tempDirectory, executePipeline };
}

export async function runWorkspaceInstallCheck(options = {}) {
  const { root, app, tempDirectory, executePipeline } =
    resolveWorkspaceInstallOptions(options);
  assertAppDirectoryExists(root, app);
  await runWorkspaceInstallInCopy(root, app, tempDirectory, executePipeline);
}

function assertAppDirectoryExists(root, app) {
  if (!existsSync(path.join(root, 'apps', app))) {
    throw new Error(`Unknown app workspace: ${app}`);
  }
}

async function runWorkspaceInstallInCopy(
  root,
  app,
  tempDirectory,
  executePipeline,
) {
  const tmp = mkdtempSync(path.join(tempDirectory, 'career-hub-vercel-'));
  log.info(`Clean-copy install check for "${app}"`, { target: tmp });
  try {
    copyWorkspaceTree(root, tmp);
    await runWorkspaceInstall(tmp, app, executePipeline);
    log.info(`Workspace-scoped install + build OK for ${app}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

if (isMainModule(import.meta.url)) await runWorkspaceInstallCheck();
