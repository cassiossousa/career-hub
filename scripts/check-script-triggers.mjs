#!/usr/bin/env node

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createLogger } from './logger.mjs';
import { packageManifestPaths } from './package-manifest-paths.mjs';
import { repoGates } from './pre-push/pre-push-gates.mjs';
import { VERIFY_ALL_STEPS, VERIFY_PUSH_STEPS } from './verify-suites.mjs';

const log = createLogger('check-script-triggers');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHECK_NAME = /^check-/;

// Scripts that are intentionally manual/on-demand and don't need automatic triggers
const MANUAL_SCRIPTS = new Set([
  'check-analyze-bundle',
  'check-audit-runtime',
  'check-export-snapshot',
  'check-test-changed',
  'check-test', // manual test runner, not part of verify-all
]);

function normalizeScriptPath(scriptPath) {
  return path.normalize(scriptPath).replaceAll('\\', '/');
}

function verifyStepKeys(steps) {
  return new Set(
    steps.map((step) => {
      const workspaceIndex = step.args.indexOf('--workspace');
      const workspace =
        workspaceIndex === -1 ? 'root' : step.args[workspaceIndex + 1];
      return `${workspace}:${step.name}`;
    }),
  );
}

function hasRootOrWorkspaceCommand(commands, check) {
  return (
    commands.has(`${check.workspace}:${check.name}`) ||
    commands.has(`root:${check.name}`)
  );
}

function isTriggeredInCiSuite(check, verifyKeys, verifyAllRunsInCi) {
  if (!verifyAllRunsInCi) return false;
  return (
    verifyKeys.has(`${check.workspace}:${check.name}`) ||
    verifyKeys.has(`root:${check.name}`)
  );
}

// Workspace check-test scripts are triggered by the root check-test plan
// which fans out to all workspaces via the orchestrator
function isTriggeredByPlan(check, verifyKeys, verifyAllRunsInCi) {
  // If root check-test is in verify-all and this is a workspace check-test,
  // it's triggered by the orchestrator plan
  if (
    check.name === 'check-test' &&
    check.workspace !== 'career-hub' &&
    verifyAllRunsInCi &&
    verifyKeys.has('root:check-test')
  ) {
    return true;
  }
  return false;
}

function isTriggeredByPrePush(check, prePushPaths) {
  return Boolean(
    check.scriptPath && prePushPaths.has(normalizeScriptPath(check.scriptPath)),
  );
}

function isUntriggeredCheck(check, context) {
  // Skip manual/on-demand scripts that are intentionally not auto-triggered
  if (MANUAL_SCRIPTS.has(check.name)) return false;

  const triggered = [
    hasRootOrWorkspaceCommand(context.ciCommands, check),
    hasRootOrWorkspaceCommand(context.preCommitCommands, check),
    isTriggeredInCiSuite(check, context.verifyKeys, context.verifyAllRunsInCi),
    isTriggeredByPrePush(check, context.prePushPaths),
    isTriggeredByPlan(check, context.verifyKeys, context.verifyAllRunsInCi),
  ];
  return !triggered.includes(true);
}

export function findUntriggeredChecks(
  checks,
  {
    ciCommands: ciCommandSet,
    preCommitCommands: preCommitCommandSet,
    verifySteps,
    prePushScriptPaths: prePushPaths,
  },
) {
  const verifyKeys = verifyStepKeys(verifySteps);
  const verifyAllRunsInCi = ciCommandSet.has('root:verify-all');
  const normalizedPrePushPaths = new Set(
    [...prePushPaths].map(normalizeScriptPath),
  );

  const context = {
    ciCommands: ciCommandSet,
    preCommitCommands: preCommitCommandSet,
    verifyKeys,
    verifyAllRunsInCi,
    prePushPaths: normalizedPrePushPaths,
  };
  return checks
    .filter((check) => isUntriggeredCheck(check, context))
    .map((check) => `${check.workspace}:${check.name}`)
    .toSorted();
}

function directNodeScript(command, manifestPath) {
  const match = command.match(/^node(?:\.exe)?\s+["']?([^"'`\s]+)/);
  return match ? path.resolve(path.dirname(manifestPath), match[1]) : undefined;
}

function packageChecks(root) {
  return packageManifestPaths(root).flatMap((manifestPath) => {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    return Object.entries(manifest.scripts ?? {})
      .filter(([name]) => CHECK_NAME.test(name))
      .map(([name, command]) => ({
        name,
        workspace: manifest.name,
        scriptPath: directNodeScript(command, manifestPath),
      }));
  });
}

function workflowFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filePath = path.join(directory, entry.name);
    if (entry.isDirectory()) return workflowFiles(filePath);
    return entry.isFile() && /\.(?:yml|yaml)$/i.test(entry.name)
      ? [filePath]
      : [];
  });
}

export function isAutomaticallyTriggeredWorkflow(source) {
  return (
    /^on:\s*(?:push|pull_request|pull_request_target|schedule|merge_group)\b/m.test(
      source,
    ) ||
    /^on:\s*\[[^\]]*(?:push|pull_request|pull_request_target|schedule|merge_group)/m.test(
      source,
    ) ||
    /^ {2}(?:push|pull_request|pull_request_target|schedule|merge_group):/m.test(
      source,
    )
  );
}

function commandsFromText(source) {
  return [...source.matchAll(/\bnpm\s+run\s+([^\s]+)/g)].map(([, name]) => {
    return `root:${name}`;
  });
}

function ciCommands(root) {
  return new Set(
    workflowFiles(path.join(root, '.github', 'workflows')).flatMap(
      (filePath) => {
        const source = readFileSync(filePath, 'utf8');
        return isAutomaticallyTriggeredWorkflow(source)
          ? commandsFromText(source)
          : [];
      },
    ),
  );
}

function preCommitCommands(root) {
  const hookPath = path.join(root, '.husky', 'pre-commit');
  const hook = readFileSync(hookPath, 'utf8');
  const sources = [hook];
  if (hook.includes('lint-staged')) {
    sources.push(
      readFileSync(path.join(root, 'lint-staged.config.mjs'), 'utf8'),
    );
  }
  return new Set(sources.flatMap(commandsFromText));
}

function prePushScriptPaths(root) {
  return new Set(
    repoGates(root, path.resolve(ROOT, '..', 'job-tracker-api'))
      .map((gate) => gate.argv[1])
      .filter((scriptPath) => path.isAbsolute(scriptPath))
      .map(normalizeScriptPath),
  );
}

export function findRepositoryUntriggeredChecks(root = ROOT) {
  const commands = ciCommands(root);
  const allSteps = [...VERIFY_ALL_STEPS, ...VERIFY_PUSH_STEPS];
  return findUntriggeredChecks(packageChecks(root), {
    ciCommands: commands,
    preCommitCommands: preCommitCommands(root),
    verifySteps: allSteps,
    prePushScriptPaths: prePushScriptPaths(root),
  });
}

export function inspectScriptTriggers(root = ROOT) {
  const untriggered = findRepositoryUntriggeredChecks(root);
  if (untriggered.length > 0) {
    return {
      passed: false,
      message:
        'Script checks without an automatic pre-commit, pre-push, or CI trigger:\n' +
        untriggered.join('\n'),
    };
  }
  return { passed: true, message: 'script triggers: passed' };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  const result = inspectScriptTriggers();
  if (result.passed) {
    log.info(result.message);
  } else {
    log.error(result.message);
  }
  if (!result.passed) process.exitCode = 1;
}
