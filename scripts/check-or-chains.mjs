import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { resolveRootArg } from './repo-root.mjs';
import { walk } from './walk.mjs';

// Gate: `||` fallback chains longer than 5 operands are a readability
// hazard — long truthy/falsy cascades hide the real precedence and invite
// copy-paste drift. AST-based (same approach as check-vocab) so it counts
// flattened operands, not tokens: `a || (b || c)` is 3 operands.
// Only maximal chains are evaluated — a `||` group nested inside `&&` or
// `??` counts independently, and parens are flattened into the chain.

const ROOT = resolveRootArg();
const SCAN_DIRS = ['apps', 'packages', 'scripts'];
const SOURCE_EXT = /\.(?:[cm]?[jt]sx?)$/;
const MAX_OPERANDS = 5;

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
  'scripts/check-or-chains.mjs',
  'scripts/check-or-chains.spec.mjs',
]);

function scriptKindFor(file) {
  if (file.endsWith('.tsx') || file.endsWith('.jsx')) return ts.ScriptKind.TSX;
  if (file.endsWith('.ts')) return ts.ScriptKind.TS;
  return ts.ScriptKind.JS;
}

function unwrapParens(node) {
  let current = node;
  while (ts.isParenthesizedExpression(current)) {
    current = current.expression;
  }
  return current;
}

function isOrBinary(node) {
  return (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind === ts.SyntaxKind.BarBarToken
  );
}

// A chain root is the outermost `||` link: its nearest non-paren ancestor
// is not another `||` binary expression.
function isChainRoot(node) {
  let parent = node.parent;
  while (parent && ts.isParenthesizedExpression(parent)) {
    parent = parent.parent;
  }
  return !(parent && isOrBinary(parent));
}

function flattenOr(node, out) {
  const current = unwrapParens(node);
  if (isOrBinary(current)) {
    flattenOr(current.left, out);
    flattenOr(current.right, out);
  } else {
    out.push(current);
  }
}

function lineOf(sourceFile, node) {
  return ts.getLineAndCharacterOfPosition(sourceFile, node.getStart()).line + 1;
}

const hits = [];
for (const dir of SCAN_DIRS) {
  const abs = path.join(ROOT, dir);
  if (!existsSync(abs)) continue;
  for (const file of walk(abs, (f) => SOURCE_EXT.test(f))) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    if (SELF.has(rel)) continue;
    if (rel.split('/').some((seg) => SKIP_SEGMENTS.has(seg))) continue;
    if (rel.endsWith('.d.ts')) continue;
    const text = readFileSync(file, 'utf8');
    const sourceFile = ts.createSourceFile(
      rel,
      text,
      ts.ScriptTarget.Latest,
      true,
      scriptKindFor(file),
    );
    const visit = (node) => {
      if (isOrBinary(node) && isChainRoot(node)) {
        const operands = [];
        flattenOr(node, operands);
        if (operands.length > MAX_OPERANDS) {
          hits.push({
            file: rel,
            line: lineOf(sourceFile, node),
            operands: operands.length,
          });
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sourceFile);
  }
}

hits.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);

if (hits.length === 0) {
  console.log('check-or-chains: clean');
} else {
  console.error('`||` chains longer than 5 operands found:');
  for (const hit of hits) {
    console.error(
      `  ${hit.file}:${hit.line} operands=${hit.operands} (max ${MAX_OPERANDS})`,
    );
  }
  process.exit(1);
}
