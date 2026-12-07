#!/usr/bin/env node
// check-numeric-suffixes.mjs - filename gate: no path segment may carry a
// dot-part that ends in a bare number (`jobsBatch1.ts`, `data.2024.json`,
// `foo1.spec.ts`, `v2/`). Ordinal suffixes encode position, not meaning -
// name the artifact after what it contains. Legitimate exceptions (date-
// stamped agent docs, API-versioned config names) live in
// scripts/numeric-suffixes-allowlist.txt: one repo-relative path per line,
// or a `dir/` prefix; `#` comments allowed.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { createLogger } from './logger.mjs';
import { resolveRootArg } from './repo-root.mjs';
import { invokedAsScript } from './script-cli.mjs';

const log = createLogger('check-numeric-suffixes');
const ALLOWLIST_NAME = 'numeric-suffixes-allowlist.txt';

// Any dot-separated part of a path segment ending in digits is a numeric
// suffix: 'jobsBatch1' -> 'jobsBatch1', 'hooks.v1.json' -> parts include
// 'v1', 'foo1.spec.ts' -> parts include 'foo1'. Mid-name digits like 'i18n'
// are fine - only a trailing run on a part counts.
export function hasNumericSuffix(segment) {
  return segment.split('.').some((part) => /\d+$/.test(part));
}

export function parseAllowlist(text) {
  const exact = new Set();
  const prefixes = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) continue;
    if (line.endsWith('/')) prefixes.push(line);
    else exact.add(line);
  }
  return { exact, prefixes };
}

export function isAllowlisted(relPath, allow) {
  return (
    allow.exact.has(relPath) ||
    allow.prefixes.some((prefix) => relPath.startsWith(prefix))
  );
}

export function findViolations(files, allow) {
  return files.filter((file) => {
    if (isAllowlisted(file, allow)) return false;
    return file.split('/').some(hasNumericSuffix);
  });
}

function loadAllowlist(root) {
  const file = path.join(root, 'scripts', ALLOWLIST_NAME);
  if (!existsSync(file)) return parseAllowlist('');
  return parseAllowlist(readFileSync(file, 'utf8'));
}

function gitTrackedFiles(root) {
  return execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' })
    .split(/\r?\n/)
    .filter(Boolean);
}

async function main() {
  const root = resolveRootArg();
  const violations = findViolations(gitTrackedFiles(root), loadAllowlist(root));
  if (violations.length > 0) {
    log.error(
      'Numeric-suffix filenames are not allowed:\n' +
        violations.map((v) => `  ${v}`).join('\n') +
        '\n\nRename the artifact after what it contains (no Batch1/part2/v3 ' +
        'style suffixes). Legitimate exceptions go in ' +
        `scripts/${ALLOWLIST_NAME}.`,
    );
    process.exit(1);
  }
  log.info('Numeric-suffix check OK.');
}

const SCRIPT_URL = new URL(import.meta.url).href;
if (invokedAsScript(SCRIPT_URL)) await main();
