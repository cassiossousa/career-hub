#!/usr/bin/env node

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { packageManifestPaths } from './package-manifest-paths.mjs';
import { repoGates } from './prepushGates.mjs';
import { VERIFY_ALL_STEPS } from './verify-suites.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHECK_NAME = /^check:/;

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
  const verifyAllRunsInCi = ciCommandSet.has('root:verify:all');
  const normalizedPrePushPaths = new Set(
    [...prePushPaths].map(normalizeScriptPath),
  );

  return checks
    .filter((check) => {
      const workspaceKey = `${check.workspace}:${check.name}`;
      const rootKey = `root:${check.name}`;
      const directInCi =
        ciCommandSet.has(workspaceKey) || ciCommandSet.has(rootKey);
      const directInPreCommit =
        preCommitCommandSet.has(workspaceKey) ||
        preCommitCommandSet.has(rootKey);
      const inCiSuite =
        verifyAllRunsInCi &&
        (verifyKeys.has(workspaceKey) || verifyKeys.has(rootKey));
      const inPrePush =
        check.scriptPath &&
        normalizedPrePushPaths.has(normalizeScriptPath(check.scriptPath));
      return !directInCi && !directInPreCommit && !inCiSuite && !inPrePush;
    })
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
  return findUntriggeredChecks(packageChecks(root), {
    ciCommands: commands,
    preCommitCommands: preCommitCommands(root),
    verifySteps: VERIFY_ALL_STEPS,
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
  (result.passed ? console.log : console.error)(result.message);
  if (!result.passed) process.exitCode = 1;
}
