#!/usr/bin/env node
// Regression gate: every changed production source file or gate script must
// land with a real test in the SAME diff. A test only counts when it lives
// in the changed set AND its file contains a real assertion (a `test(`/`it(`
// call whose callback invokes `expect(...)`, `assert.*`, or a node:assert
// named import such as `strictEqual`) - a stub spec is test theater and
// fails the gate.
//
// Changed set = `git diff --name-only --diff-filter=ACMR <base>...HEAD`
// (base resolved via merge-base against origin/main, then origin/HEAD,
// then main; `--base REF` overrides) UNION uncommitted `git diff HEAD`
// UNION untracked `git ls-files --others --exclude-standard`.
//
// TARGETS (repo-relative, after exemptions below):
//   - apps/<app>/src/**/*.{ts,tsx}
//   - packages/<pkg>/**/*.{ts,tsx} - packages have no src/ dir; the whole
//     package tree (minus node_modules/dist/etc.) is the source surface.
//     Pure re-export `index.ts(x)` barrels (every top-level statement is an
//     import or export declaration, checked via the TS AST) are exempt -
//     the ui/i18n barrels are convention.
//   - scripts/**/*.{js,mjs,cjs,ts} - root gate/build/dev scripts.
// Excluded everywhere: *.d.ts, *.test.* / *.spec.*, e2e/, entrypoints/,
// contract/, content/, docs/, *.config.*, lockfiles, *.snap, *.json, *.md,
// *.css, *.html, **/services/api/generated/**.
//
// TEST MAPPING (a target is covered iff >=1 mapped file is in the changed
// set AND has a real assertion):
//   - src target foo/bar.ts(x): any changed *.test.* or *.spec.*.{ts,tsx}
//     under the same workspace source root (apps/<app>/src/ or
//     packages/<pkg>/) whose basename is `<stem>.test.<ext>` /
//     `<stem>.spec.<ext>` - sibling specs and same-stem specs elsewhere in
//     the tree both count.
//   - scripts/<name>.{js,mjs,cjs,ts}: scripts/<name>.spec.mjs, or any
//     top-level scripts/*.spec.mjs whose basename contains <name>.
//
// Allowlist: `.regression-gate-allowlist.json` at the repo root - a JSON
// array of {"path": "<repo-relative file or prefix ending in '/' >",
// "reason": "<non-empty>"}. Entries matching no target in this diff are
// warn-only; malformed entries (missing path/reason) fail the gate.
//
// Deterministic: git + filesystem + TS AST only, sorted output, arg-array
// spawn (no shell), explicit exit codes. node builtins + `typescript`
// (root devDependency) - no new deps.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { resolveRootArg } from './repo-root.mjs';

const ALLOWLIST_NAME = '.regression-gate-allowlist.json';
const BASE_REFS = ['origin/main', 'origin/HEAD', 'main'];

const SRC_EXT = /\.(?:ts|tsx)$/;
const SCRIPT_EXT = /\.(?:[cm]?js|ts)$/;
const TEST_FILE = /\.(?:test|spec)\.[cm]?[jt]sx?$/;
const BARREL_NAME = /^index\.tsx?$/;
const APP_SRC = /^apps\/[^/]+\/src\//;
const PACKAGE = /^packages\/[^/]+\//;
const ROOT_SCRIPTS = /^scripts\//;

// Path segments that mark non-source surfaces (data, generated, e2e, docs).
const EXEMPT_SEGMENTS = new Set([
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
  'e2e',
  'entrypoints',
  'contract',
  'content',
  'docs',
]);

const LOCKFILES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'uv.lock',
]);

const EXEMPT_EXT = /\.(?:json|md|css|html|snap)$/;

// Callees that prove a test asserts something: jest/vitest `expect`,
// node:assert default/strict object, and the named assert/strict imports
// node:test specs destructure (strictEqual, deepStrictEqual, ...).
const ASSERT_CALLEES = new Set([
  'expect',
  'assert',
  'strictEqual',
  'deepStrictEqual',
  'notStrictEqual',
  'notDeepStrictEqual',
  'ok',
  'fail',
  'ifError',
  'match',
  'doesNotMatch',
  'throws',
  'doesNotThrow',
  'rejects',
  'doesNotReject',
]);

function posixBasename(rel) {
  return rel.slice(rel.lastIndexOf('/') + 1);
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isExemptPath(rel) {
  const segments = rel.split('/');
  const base = posixBasename(rel);
  if (segments.some((seg) => EXEMPT_SEGMENTS.has(seg))) return true;
  if (base.includes('.config.')) return true;
  if (rel.includes('services/api/generated/')) return true;
  if (LOCKFILES.has(base)) return true;
  return EXEMPT_EXT.test(base);
}

function scriptKindFor(file) {
  if (file.endsWith('.tsx') || file.endsWith('.jsx')) {
    return ts.ScriptKind.TSX;
  }
  if (file.endsWith('.ts')) return ts.ScriptKind.TS;
  return ts.ScriptKind.JS;
}

// A barrel is a module whose every top-level statement is an import or an
// export declaration - no runtime code of its own to test.
export function isPureReexportBarrel(absPath) {
  const sourceFile = ts.createSourceFile(
    absPath,
    readFileSync(absPath, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    scriptKindFor(absPath),
  );
  if (sourceFile.statements.length === 0) return false;
  return sourceFile.statements.every(
    (statement) =>
      ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement),
  );
}

function isNonSourceName(base) {
  return base.endsWith('.d.ts') || TEST_FILE.test(base);
}

function isScriptTarget(rel, base) {
  return ROOT_SCRIPTS.test(rel) && SCRIPT_EXT.test(base);
}

function isAppSourceTarget(rel, base) {
  return APP_SRC.test(rel) && SRC_EXT.test(base);
}

function isPackageSourceFile(rel, base, root) {
  if (!PACKAGE.test(rel) || !SRC_EXT.test(base)) return false;
  if (!BARREL_NAME.test(base)) return true;
  return !isPureReexportBarrel(path.join(root, rel));
}

export function isTargetFile(rel, root) {
  if (isExemptPath(rel)) return false;
  const base = posixBasename(rel);
  if (isNonSourceName(base)) return false;
  if (isScriptTarget(rel, base)) return true;
  if (isAppSourceTarget(rel, base)) return true;
  return isPackageSourceFile(rel, base, root);
}

// The tree a target's tests must live under: apps scope to src/, packages
// scope to the package root (they have no src/ dir).
export function workspaceSourceRoot(target) {
  if (target.startsWith('scripts/')) return 'scripts/';
  const segments = target.split('/');
  if (segments[0] === 'apps') return segments.slice(0, 3).join('/') + '/';
  return segments.slice(0, 2).join('/') + '/';
}

function stemOf(rel) {
  return posixBasename(rel).replace(/\.(?:ts|tsx|[cm]?js)$/, '');
}

// Concrete + pattern expectations shown in FAIL output.
export function expectedTestsFor(target) {
  if (target.startsWith('scripts/')) {
    const name = stemOf(target);
    return [
      `scripts/${name}.spec.mjs`,
      `or any top-level scripts/*.spec.mjs containing "${name}"`,
    ];
  }
  const root = workspaceSourceRoot(target);
  const stem = escapeRegExp(stemOf(target));
  return [
    `a sibling ${stemOf(target)}.test.ts(x)/.spec.ts(x)`,
    `or any ${root}** file named ${stem}.{test,spec}.{ts,tsx}`,
  ];
}

// Changed files that map to `target` as its covering test(s).
export function coveringTests(target, changedSet) {
  if (target.startsWith('scripts/')) {
    const name = stemOf(target);
    const primary = `scripts/${name}.spec.mjs`;
    return [...changedSet]
      .filter(
        (file) =>
          file === primary ||
          (file.startsWith('scripts/') &&
            file.split('/').length === 2 &&
            file.endsWith('.spec.mjs') &&
            posixBasename(file).includes(name)),
      )
      .toSorted();
  }
  const root = workspaceSourceRoot(target);
  const stem = stemOf(target);
  const testName = new RegExp(
    `^${escapeRegExp(stem)}\\.(?:test|spec)\\.(?:ts|tsx)$`,
  );
  return [...changedSet]
    .filter(
      (file) => file.startsWith(root) && testName.test(posixBasename(file)),
    )
    .toSorted();
}

// Unwrap parens/as/satisfies plus property-access and call wrappers to find
// the root identifier of a callee: `expect(x).toBe(y)` -> `expect`,
// `assert.strictEqual(a, b)` -> `assert`, `it.each(c)(n, f)` -> `it`.
function isTransparentWrapper(node) {
  return (
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node)
  );
}

function isAccessWrapper(node) {
  return ts.isPropertyAccessExpression(node) || ts.isCallExpression(node);
}

function calleeRootName(expression) {
  let node = expression;
  for (;;) {
    if (isTransparentWrapper(node) || isAccessWrapper(node)) {
      node = node.expression;
    } else {
      break;
    }
  }
  return ts.isIdentifier(node) ? node.text : null;
}

function isFunctionCallback(node) {
  return ts.isArrowFunction(node) || ts.isFunctionExpression(node);
}

function containsAssertionCall(node) {
  let found = false;
  const visit = (current) => {
    if (found) return;
    if (ts.isCallExpression(current)) {
      const root = calleeRootName(current.expression);
      if (root !== null && ASSERT_CALLEES.has(root)) {
        found = true;
        return;
      }
    }
    ts.forEachChild(current, visit);
  };
  visit(node);
  return found;
}

function isAssertionTestCall(node) {
  if (!ts.isCallExpression(node)) return false;
  const root = calleeRootName(node.expression);
  if (root !== 'test' && root !== 'it') return false;
  const callback = node.arguments.find(isFunctionCallback);
  return callback !== undefined && containsAssertionCall(callback);
}

// True when the file has at least one `test(`/`it(` call whose callback
// body performs a real assertion. `test('x', () => {})` does NOT count.
export function fileHasRealAssertion(absPath) {
  const sourceFile = ts.createSourceFile(
    absPath,
    readFileSync(absPath, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    scriptKindFor(absPath),
  );
  let found = false;
  const visit = (node) => {
    if (found) return;
    if (isAssertionTestCall(node)) {
      found = true;
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return found;
}

function git(args, cwd) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim();
}

function gitTry(args, cwd) {
  try {
    return git(args, cwd);
  } catch {
    return '';
  }
}

export function resolveBase(root, baseRef = null) {
  if (baseRef) return baseRef;
  for (const ref of BASE_REFS) {
    const mergeBase = gitTry(['merge-base', 'HEAD', ref], root);
    if (mergeBase) return mergeBase;
  }
  return null;
}

export function collectChangedFiles(root, base) {
  const files = new Set();
  const collect = (output) => {
    for (const line of output.split('\n')) {
      const file = line.trim().replaceAll('\\', '/');
      if (file) files.add(file);
    }
  };
  collect(
    gitTry(
      ['diff', '--name-only', '--diff-filter=ACMR', `${base}...HEAD`],
      root,
    ),
  );
  collect(gitTry(['diff', '--name-only', '--diff-filter=ACMR', 'HEAD'], root));
  collect(gitTry(['ls-files', '--others', '--exclude-standard'], root));
  return [...files]
    .filter((file) => existsSync(path.join(root, file)))
    .toSorted();
}

function allowlistMatches(target, entryPath) {
  return (
    entryPath === target ||
    (entryPath.endsWith('/') && target.startsWith(entryPath))
  );
}

// Returns { entries, errors }; errors are human-readable gate failures.
export function parseAllowlist(root, allowlistPath = null) {
  const file = allowlistPath ?? path.join(root, ALLOWLIST_NAME);
  if (!existsSync(file)) return { entries: [], errors: [] };
  let data;
  try {
    data = JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return { entries: [], errors: [`${ALLOWLIST_NAME}: invalid JSON`] };
  }
  if (!Array.isArray(data)) {
    return { entries: [], errors: [`${ALLOWLIST_NAME}: must be a JSON array`] };
  }
  const entries = [];
  const errors = [];
  data.forEach((item, index) => {
    const result = allowlistEntry(item, index);
    if ('error' in result) {
      errors.push(result.error);
      return;
    }
    entries.push(result.entry);
  });
  return { entries, errors };
}

function allowlistEntryError(index) {
  return `${ALLOWLIST_NAME}: entry ${index} needs non-empty "path" and "reason"`;
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function allowlistEntry(item, index) {
  if (item === null || typeof item !== 'object') {
    return { error: allowlistEntryError(index) };
  }
  const entryPath = item.path;
  const reason = item.reason;
  if (!isNonEmptyString(entryPath) || !isNonEmptyString(reason)) {
    return { error: allowlistEntryError(index) };
  }
  return { entry: { path: entryPath.trim(), reason: reason.trim() } };
}

function createAssertionChecker(root) {
  const cache = new Map();
  return (rel) => {
    if (!cache.has(rel)) {
      let ok = false;
      try {
        ok = fileHasRealAssertion(path.join(root, rel));
      } catch {
        ok = false;
      }
      cache.set(rel, ok);
    }
    return cache.get(rel);
  };
}

function collectTargetFailures(targets, changedSet, entries, hasAssertion) {
  const failures = [];
  for (const target of targets) {
    const allowEntry = entries.find((entry) =>
      allowlistMatches(target, entry.path),
    );
    if (allowEntry) continue;
    const proving = coveringTests(target, changedSet).filter(hasAssertion);
    if (proving.length === 0) {
      failures.push({ target, expected: expectedTestsFor(target) });
    }
  }
  return failures;
}

function staleAllowlistEntries(entries, targets) {
  return entries.filter(
    (entry) => !targets.some((target) => allowlistMatches(target, entry.path)),
  );
}

function warnStaleEntries(staleEntries) {
  for (const entry of staleEntries) {
    console.warn(
      `check-new-code-tests: allowlist entry "${entry.path}" matches no target in this diff (reason: ${entry.reason}) - warn-only.`,
    );
  }
}

function reportFailures(failures) {
  for (const failure of failures) {
    if (typeof failure === 'string') {
      console.error(`FAIL: ${failure}`);
      continue;
    }
    console.error(`FAIL: ${failure.target} has no covering test in this diff`);
    for (const expected of failure.expected) {
      console.error(`  expected: ${expected}`);
    }
  }
  console.error(
    'Add the test in the same change, or record a justified .regression-gate-allowlist.json entry.',
  );
}

export function run(root, { baseRef = null, allowlist = null } = {}) {
  const base = resolveBase(root, baseRef);
  if (!base) {
    console.log(
      'check-new-code-tests: no base ref (origin/main, origin/HEAD, main) - skipping.',
    );
    return 0;
  }
  const changed = collectChangedFiles(root, base);
  const changedSet = new Set(changed);
  const targets = changed.filter((file) => isTargetFile(file, root));
  const { entries, errors } = parseAllowlist(root, allowlist);
  const hasAssertion = createAssertionChecker(root);

  const failures = [
    ...errors,
    ...collectTargetFailures(targets, changedSet, entries, hasAssertion),
  ];
  const staleEntries = staleAllowlistEntries(entries, targets);
  warnStaleEntries(staleEntries);

  if (failures.length > 0) {
    reportFailures(failures);
    return 1;
  }

  console.log(
    `check-new-code-tests: ${targets.length} target file(s) covered, ${staleEntries.length} stale allowlist warn(s) (${changed.length} changed file(s) vs ${base.slice(0, 12)})`,
  );
  return 0;
}

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  if (index === -1) return null;
  const value = process.argv[index + 1];
  return value === undefined ? null : value;
}

const invokedAsScript =
  process.argv[1] &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;

if (invokedAsScript) {
  const allowlistArg = argValue('--allowlist');
  process.exitCode = run(resolveRootArg(), {
    baseRef: argValue('--base'),
    allowlist: allowlistArg ? path.resolve(allowlistArg) : null,
  });
}
