#!/usr/bin/env node

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createLogger } from './logger.mjs';
import { packageManifestPaths } from './package-manifest-paths.mjs';

const log = createLogger('check-script-orchestration');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SINGLE_PROCESS_GATES = new Set([
  'scripts/check-case-sensitivity.mjs',
  'scripts/check-numeric-suffixes.mjs',
  'scripts/check-duplicate-code.mjs',
  'scripts/check-mutation-diff.mjs',
  'scripts/new-code/check-new-code-tests.mjs',
  'scripts/check-tree.mjs',
  'apps/professional-portfolio/scripts/check-visual-baseline-drift.mjs',
  // Manual/on-demand tools - not gates, exempt from orchestrator requirement
  'scripts/analyze-bundle.mjs',
  'scripts/test-changed.mjs',
  'apps/professional-portfolio/scripts/run-runtime-audit.mjs',
]);

function scriptFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) return scriptFiles(absolute);
    return entry.isFile() && entry.name.endsWith('.mjs') ? [absolute] : [];
  });
}

function packageScripts(root) {
  return packageManifestPaths(root).flatMap((manifestPath) => {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
    return Object.entries(manifest.scripts ?? {}).map(([name, command]) => [
      manifestPath,
      name,
      command,
    ]);
  });
}

function gatedScriptTargets(root) {
  return new Set(
    packageScripts(root)
      .filter(([, name]) => name.startsWith('check-'))
      .map(([manifestPath, , command]) => {
        const match = command.match(/^node(?:\.exe)?\s+["']?([^"'`\s]+)/);
        return match
          ? path
              .relative(
                root,
                path.resolve(path.dirname(manifestPath), match[1]),
              )
              .replaceAll('\\', '/')
          : null;
      })
      .filter((relative) => relative !== null),
  );
}

function scriptDirectories(root) {
  return [
    path.join(root, 'scripts'),
    ...packageManifestPaths(root)
      .slice(1)
      .map((manifestPath) => path.join(path.dirname(manifestPath), 'scripts')),
  ].filter(existsSync);
}

export function orchestratorExecutionViolation(relative, source) {
  const childProcessImport =
    /(?:from\s*|import\s*\()\s*['"]node:child_process['"]/.test(source);
  const processRunnerImport =
    /(?:from\s*|import\s*\()\s*['"][^'"]*scripts[/\\]script-runner\.mjs['"]/.test(
      source,
    );
  const processExecution =
    /\b(?:spawn|spawnSync|exec|execSync|execFile|execFileSync)\s*\(/.test(
      source,
    );
  const npmInvocation =
    /\b(?:npm|npm\.cmd)\s+(?:run|exec|install|ci|exec)\b/i.test(source);
  if (processRunnerImport) {
    return `${relative}: orchestrators must not import script-runner`;
  }
  if (childProcessImport || processExecution || npmInvocation) {
    return `${relative}: orchestrators may only define plans and scheduling`;
  }
  return null;
}

function findOrchestratorExecutionViolations(root) {
  const directory = path.join(root, 'orchestrators');
  if (!existsSync(directory)) return [];
  return scriptFiles(directory)
    .map((file) => {
      const relative = path.relative(root, file).replaceAll('\\', '/');
      return orchestratorExecutionViolation(
        relative,
        readFileSync(file, 'utf8'),
      );
    })
    .filter((violation) => violation !== null);
}

function directProcessViolation(file, root, targets) {
  const relative = path.relative(root, file).replaceAll('\\', '/');
  if (!targets.has(relative) || SINGLE_PROCESS_GATES.has(relative)) return null;
  const source = readFileSync(file, 'utf8');
  const directProcessCall =
    /(?<!\.)\b(?:spawn|spawnSync|exec|execSync|execFile|execFileSync)\s*\(/.test(
      source,
    );
  return directProcessCall
    ? `${relative}: use the shared script orchestrator`
    : null;
}

function findDirectProcessViolations(root) {
  const targets = gatedScriptTargets(root);
  return scriptDirectories(root)
    .flatMap((directory) => scriptFiles(directory))
    .map((file) => directProcessViolation(file, root, targets))
    .filter((violation) => violation !== null);
}

function findShellChainViolations(root) {
  const violations = [];
  for (const [manifestPath, name, command] of packageScripts(root)) {
    if (/^(?:check|verify)-/.test(name) && command.includes('&&')) {
      const relative = path.relative(root, manifestPath).replaceAll('\\', '/');
      violations.push(`${relative}:${name}: shell-chained verification script`);
    }
  }
  return violations;
}

export function findOrchestrationViolations(root = ROOT) {
  return [
    ...findDirectProcessViolations(root),
    ...findShellChainViolations(root),
    ...findOrchestratorExecutionViolations(root),
  ].toSorted();
}

export function assertNoOrchestrationViolations(root = ROOT) {
  const violations = findOrchestrationViolations(root);
  if (violations.length === 0) return;
  throw new Error(`Script orchestration violations:\n${violations.join('\n')}`);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  try {
    assertNoOrchestrationViolations();
    log.info('script orchestration: passed');
  } catch (error) {
    log.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
