#!/usr/bin/env node

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ALLOWED = new Set([
  'scripts/script-orchestrator.mjs',
  'scripts/check-clones.mjs',
  'scripts/check-new-code-tests.mjs',
  'scripts/run-scripts-coverage.mjs',
  'scripts/run-stryker.mjs',
  'scripts/spec-helpers.mjs',
  'scripts/test-changed.mjs',
]);

function scriptFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) return scriptFiles(absolute);
    return entry.isFile() && entry.name.endsWith('.mjs') ? [absolute] : [];
  });
}

function findDirectSpawnViolations(root, scriptsDirectory) {
  const violations = [];
  for (const file of scriptFiles(scriptsDirectory)) {
    const relative = path.relative(root, file).replaceAll('\\', '/');
    if (ALLOWED.has(relative)) continue;
    if (relative.endsWith('.spec.mjs') || relative.endsWith('Fixture.mjs'))
      continue;
    const source = readFileSync(file, 'utf8');
    if (/(?<!\.)\b(?:spawn|spawnSync|exec|execSync)\s*\(/.test(source)) {
      violations.push(`${relative}: direct child process orchestration`);
    }
  }
  return violations;
}

function findShellChainViolations(root) {
  const packageJson = JSON.parse(
    readFileSync(path.join(root, 'package.json'), 'utf8'),
  );
  const violations = [];
  for (const [name, command] of Object.entries(packageJson.scripts ?? {})) {
    if (/^(?:verify):/.test(name) && command.includes('&&')) {
      violations.push(`package.json:${name}: shell-chained verify script`);
    }
  }
  return violations;
}

export function findOrchestrationViolations(root = ROOT) {
  const scriptsDirectory = path.join(root, 'scripts');
  return [
    ...findDirectSpawnViolations(root, scriptsDirectory),
    ...findShellChainViolations(root),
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
    console.log('script orchestration: passed');
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
