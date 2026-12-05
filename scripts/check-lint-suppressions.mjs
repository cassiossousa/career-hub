import { readFileSync } from 'node:fs';
import {
  hasSkippedSegment,
  ROOT,
  sourceFiles,
  toRelPath,
} from './check-gate-lib.mjs';
import { createLogger } from './logger.mjs';

// Gate: lint/type suppressions are forbidden (AGENTS.md "NO Linter/Type
// Suppressions"). Any eslint-disable / oxlint-disable / biome-ignore /
// prettier-ignore / @ts-* comment outside the vendored allowlist fails.
// Fix the code instead of silencing the rule.

// Vendored/generated artifacts whose contents are owned upstream.
const ALLOWLIST = new Set(['apps/job-tracker/public/mockServiceWorker.js']);

// This checker and its spec necessarily contain the pattern strings.
const log = createLogger('check-lint-suppressions');
const SELF = new Set([
  'scripts/check-lint-suppressions.mjs',
  'scripts/check-lint-suppressions.spec.mjs',
]);

const SUPPRESSION =
  /eslint-disable|oxlint-disable|biome-ignore|prettier-ignore|@ts-ignore|@ts-expect-error|@ts-nocheck/;

const hits = [];
for (const file of sourceFiles(ROOT)) {
  const rel = toRelPath(ROOT, file);
  if (ALLOWLIST.has(rel) || SELF.has(rel)) continue;
  if (hasSkippedSegment(rel)) continue;
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((text, index) => {
    if (SUPPRESSION.test(text)) {
      hits.push({ file: rel, line: index + 1, text: text.trim() });
    }
  });
}

if (hits.length === 0) {
  log.info('check-lint-suppressions: clean');
} else {
  log.error(
    'Lint/type suppressions found - fix the code, do not silence rules:',
  );
  for (const hit of hits) {
    log.error(`  ${hit.file}:${hit.line}  ${hit.text}`);
  }
  process.exit(1);
}
