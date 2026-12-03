import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { resolveRootArg } from './repo-root.mjs';
import { walk } from './walk.mjs';

// Gate: giant module-level array/object literals are data that wants to
// live in a data file, a generated artifact, or a typed fixture - not
// inline in a module where it inflates review diffs and bypasses the
// snapshot/content gates. Counts OFFENDING LITERALS per file (module-level
// `const X = [...]` / `const X = {...}` only - function-local and nested
// literals are exempt) and compares against a committed baseline with
// ratchet semantics: above baseline fails, below baseline asks to shrink
// the baseline.
//
// Baseline format (scripts/data-literals-baseline.txt):
//   relpath=count   one per line, `#` comments allowed.

const ROOT = resolveRootArg();
const SCAN_DIRS = ['apps', 'packages', 'scripts'];
const SOURCE_EXT = /\.(?:[cm]?[jt]sx?)$/;
const MAX_ELEMENTS = 15;
const BASELINE_PATH = path.join('scripts', 'data-literals-baseline.txt');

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

// Exempt path fragments - dictionaries, committed data snapshots, API
// contracts, MSW mocks, generated artifacts, and the shared testkit are
// data-by-design surfaces.
const EXEMPT_FRAGMENTS = [
  'i18n/locales',
  '/data/',
  '/contract/',
  'mocks',
  'generated',
  'testkit',
];

// This checker and its spec necessarily contain the pattern strings.
const SELF = new Set([
  'scripts/check-data-literals.mjs',
  'scripts/check-data-literals.spec.mjs',
]);

function scriptKindFor(file) {
  if (file.endsWith('.tsx') || file.endsWith('.jsx')) return ts.ScriptKind.TSX;
  if (file.endsWith('.ts')) return ts.ScriptKind.TS;
  return ts.ScriptKind.JS;
}

function isExempt(rel) {
  if (SELF.has(rel)) return true;
  if (rel.endsWith('.d.ts') || /\.spec\.[cm]?[jt]sx?$/.test(rel)) return true;
  if (rel.split('/').some((seg) => SKIP_SEGMENTS.has(seg))) return true;
  return EXEMPT_FRAGMENTS.some((frag) => rel.includes(frag));
}

function unwrapParens(node) {
  let current = node;
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function literalElementCount(node) {
  const init = unwrapParens(node);
  if (ts.isArrayLiteralExpression(init)) return init.elements.length;
  if (ts.isObjectLiteralExpression(init)) return init.properties.length;
  return 0;
}

function isModuleLiteralViolation(decl) {
  return (
    decl.initializer !== undefined &&
    literalElementCount(decl.initializer) > MAX_ELEMENTS
  );
}

// Only statements that sit directly on the SourceFile count as module-level;
// anything nested in a function/block is exempt by construction.
function countFileViolations(sourceFile) {
  let count = 0;
  for (const statement of sourceFile.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    count += statement.declarationList.declarations.filter(
      isModuleLiteralViolation,
    ).length;
  }
  return count;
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
for (const dir of SCAN_DIRS) {
  const abs = path.join(ROOT, dir);
  if (!existsSync(abs)) continue;
  for (const file of walk(abs, (f) => SOURCE_EXT.test(f))) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    if (isExempt(rel)) continue;
    const text = readFileSync(file, 'utf8');
    const sourceFile = ts.createSourceFile(
      rel,
      text,
      ts.ScriptTarget.Latest,
      true,
      scriptKindFor(file),
    );
    const count = countFileViolations(sourceFile);
    if (count > 0) actual.set(rel, count);
  }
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
// Baseline entries whose file no longer offends at all are stale too.
for (const [rel, allowed] of [...baseline.entries()].toSorted((a, b) =>
  a[0].localeCompare(b[0]),
)) {
  if (allowed > 0 && !actual.has(rel)) {
    shrinkNotes.push({ rel, count: 0, allowed });
  }
}

if (failures.length > 0) {
  console.error(
    'Module-level literals over 15 elements above the baseline found:',
  );
  for (const { rel, count, allowed } of failures) {
    console.error(`  ${rel} count=${count} (baseline ${allowed})`);
  }
  console.error(
    'Move the data to a data file/fixture or reduce it - do not raise the baseline.',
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
console.log(
  `check-data-literals: clean (${actual.size} file(s) at/under baseline)`,
);
