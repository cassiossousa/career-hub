import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { resolveRootArg } from './repo-root.mjs';
import { walk } from './walk.mjs';

// Gate: lint/type suppressions are forbidden (AGENTS.md "NO Linter/Type
// Suppressions"). Any eslint-disable / oxlint-disable / biome-ignore /
// prettier-ignore / @ts-* comment outside the vendored allowlist fails.
// Fix the code instead of silencing the rule.

const ROOT = resolveRootArg();
const SCAN_DIRS = ['apps', 'packages', 'scripts'];
const SOURCE_EXT = /\.(?:[cm]?[jt]sx?)$/;

// Vendored/generated artifacts whose contents are owned upstream.
const ALLOWLIST = new Set(['apps/job-tracker/public/mockServiceWorker.js']);

// This checker and its spec necessarily contain the pattern strings.
const SELF = new Set([
  'scripts/check-lint-suppressions.mjs',
  'scripts/check-lint-suppressions.spec.mjs',
]);

const SKIP_SEGMENTS = new Set([
  'node_modules',
  'dist',
  'coverage',
  '.output',
  '.wxt',
  '.vercel',
  '.stryker-tmp',
  '.memlab',
  '.lighthouseci',
  'playwright-report',
  'test-results',
  'generated',
]);

const SUPPRESSION =
  /eslint-disable|oxlint-disable|biome-ignore|prettier-ignore|@ts-ignore|@ts-expect-error|@ts-nocheck/;

const hits = [];
for (const dir of SCAN_DIRS) {
  const abs = path.join(ROOT, dir);
  if (!existsSync(abs)) continue;
  for (const file of walk(abs, (f) => SOURCE_EXT.test(f))) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    if (ALLOWLIST.has(rel) || SELF.has(rel)) continue;
    if (rel.split('/').some((seg) => SKIP_SEGMENTS.has(seg))) continue;
    const lines = readFileSync(file, 'utf8').split('\n');
    lines.forEach((text, index) => {
      if (SUPPRESSION.test(text)) {
        hits.push({ file: rel, line: index + 1, text: text.trim() });
      }
    });
  }
}

if (hits.length === 0) {
  console.log('check-lint-suppressions: clean');
} else {
  console.error(
    'Lint/type suppressions found - fix the code, do not silence rules:',
  );
  for (const hit of hits) {
    console.error(`  ${hit.file}:${hit.line}  ${hit.text}`);
  }
  process.exit(1);
}
