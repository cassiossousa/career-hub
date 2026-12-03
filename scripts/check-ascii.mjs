import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { resolveRootArg } from './repo-root.mjs';
import { walk } from './walk.mjs';

// Gate: source files must use common characters - printable ASCII for
// punctuation and symbols. Non-ASCII *letters* stay allowed because pt-BR
// locale strings legitimately need accents, but typographic dashes, dots,
// curly quotes, emoji, and other symbols must be written as ASCII
// equivalents so diffs, greps, and reviews stay unambiguous across tools
// and fonts.
//
// Allowed: 0x20-0x7E plus tab/LF/CR, and any non-ASCII Unicode letter,
// number, or combining mark. Everything else is a violation.
//
// Counts violating CHARACTERS per file and compares against a committed
// baseline with ratchet semantics: above baseline fails, below baseline
// asks to shrink the baseline.
//
// Baseline format (scripts/ascii-baseline.txt):
//   relpath=count   one per line, `#` comments allowed.

const ROOT = resolveRootArg();
const SCAN_DIRS = ['apps', 'packages', 'scripts'];
const SOURCE_EXT = /\.(?:[cm]?[jt]sx?)$/;
const BASELINE_PATH = path.join('scripts', 'ascii-baseline.txt');
const MAX_REPORTED_SPOTS = 10;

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

// This checker and its spec necessarily contain the pattern strings.
const SELF = new Set([
  'scripts/check-ascii.mjs',
  'scripts/check-ascii.spec.mjs',
]);

// Unicode letters, numbers, and combining marks are allowed outside ASCII
// (accents, CJK ideographs, etc.); every other non-ASCII code point is not.
const LETTERISH = /[\p{L}\p{N}\p{M}]/u;

function isViolation(ch) {
  const cp = ch.codePointAt(0);
  if (cp < 0x20) return cp !== 0x09 && cp !== 0x0a && cp !== 0x0d;
  if (cp <= 0x7e) return false;
  return !LETTERISH.test(ch);
}

function collectViolations(text) {
  const violations = [];
  let line = 1;
  let lineStart = 0;
  let offset = 0;
  for (const ch of text) {
    if (ch === '\n') {
      line += 1;
      lineStart = offset + 1;
    }
    if (isViolation(ch)) {
      violations.push({
        line,
        col: offset - lineStart + 1,
        char: ch,
        cp: ch.codePointAt(0).toString(16).toUpperCase(),
      });
    }
    offset += ch.length;
  }
  return violations;
}

function isExempt(rel) {
  if (SELF.has(rel)) return true;
  if (rel.endsWith('.d.ts')) return true;
  return rel.split('/').some((seg) => SKIP_SEGMENTS.has(seg));
}

function validBaselineEntry(rel, count) {
  return rel !== '' && Number.isInteger(count) && count >= 0;
}

function parseBaselineEntry(raw) {
  const line = raw.trim();
  if (!line || line.startsWith('#')) return null;
  const eq = line.lastIndexOf('=');
  if (eq === -1) return null;
  const rel = line.slice(0, eq).trim().replaceAll('\\', '/');
  const count = Number.parseInt(line.slice(eq + 1).trim(), 10);
  if (!validBaselineEntry(rel, count)) return null;
  return [rel, count];
}

function parseBaseline(root) {
  const file = path.join(root, BASELINE_PATH);
  const baseline = new Map();
  if (!existsSync(file)) return baseline;
  for (const raw of readFileSync(file, 'utf8').split('\n')) {
    const entry = parseBaselineEntry(raw);
    if (entry) baseline.set(entry[0], entry[1]);
  }
  return baseline;
}

const actual = new Map();
const spots = new Map();

function scanFile(file) {
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  if (isExempt(rel)) return;
  const violations = collectViolations(readFileSync(file, 'utf8'));
  if (violations.length === 0) return;
  actual.set(rel, violations.length);
  spots.set(rel, violations);
}

for (const dir of SCAN_DIRS) {
  const abs = path.join(ROOT, dir);
  if (!existsSync(abs)) continue;
  for (const file of walk(abs, (f) => SOURCE_EXT.test(f))) {
    scanFile(file);
  }
}
// Root-level config/tooling files (eslint.config.ts, vite configs, ...) sit
// outside SCAN_DIRS but are held to the same rule.
for (const entry of readdirSync(ROOT, { withFileTypes: true })) {
  if (!entry.isFile() || !SOURCE_EXT.test(entry.name)) continue;
  scanFile(path.join(ROOT, entry.name));
}

const baseline = parseBaseline(ROOT);
const failures = [];
const shrinkNotes = [];

for (const [rel, count] of [...actual.entries()].toSorted((a, b) =>
  a[0].localeCompare(b[0]),
)) {
  const allowed = baseline.get(rel) ?? 0;
  if (count > allowed) {
    failures.push({ rel, count, allowed });
  } else if (count < allowed) {
    shrinkNotes.push({ rel, count, allowed });
  }
}
for (const [rel, allowed] of [...baseline.entries()].toSorted((a, b) =>
  a[0].localeCompare(b[0]),
)) {
  if (allowed > 0 && !actual.has(rel)) {
    shrinkNotes.push({ rel, count: 0, allowed });
  }
}

if (failures.length > 0) {
  console.error('Non-ASCII punctuation/symbols above the baseline found:');
  for (const { rel, count, allowed } of failures) {
    console.error(`  ${rel} count=${count} (baseline ${allowed})`);
    for (const spot of (spots.get(rel) ?? []).slice(0, MAX_REPORTED_SPOTS)) {
      console.error(
        `    ${rel}:${spot.line}:${spot.col} U+${spot.cp} ${JSON.stringify(spot.char)}`,
      );
    }
  }
  console.error(
    'Replace typographic characters with ASCII equivalents - do not raise the baseline.',
  );
}
if (shrinkNotes.length > 0) {
  console.error('shrink the baseline - counts dropped below it:');
  for (const { rel, count, allowed } of shrinkNotes) {
    console.error(`  ${rel} count=${count} (baseline ${allowed})`);
  }
}

if (failures.length > 0) {
  process.exit(1);
}
console.log(`check-ascii: clean (${actual.size} file(s) at/under baseline)`);
