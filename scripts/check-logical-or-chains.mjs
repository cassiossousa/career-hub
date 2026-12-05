import { readFileSync } from 'node:fs';
import ts from 'typescript';
import {
  hasSkippedSegment,
  ROOT,
  scanEntries,
  tsSourceFile,
} from './check-gate-lib.mjs';
import { createLogger } from './logger.mjs';

// Gate: `||` fallback chains longer than 5 operands are a readability
// hazard - long truthy/falsy cascades hide the real precedence and invite
// copy-paste drift. AST-based (same approach as check-vocabulary) so it counts
// flattened operands, not tokens: `a || (b || c)` is 3 operands.
// Only maximal chains are evaluated - a `||` group nested inside `&&` or
// `??` counts independently, and parens are flattened into the chain.

const MAX_OPERANDS = 5;

const log = createLogger('check-logical-or-chains');

// This checker and its spec necessarily contain the pattern strings.
const SELF = new Set([
  'scripts/check-logical-or-chains.mjs',
  'scripts/check-logical-or-chains.spec.mjs',
]);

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
const isExempt = (rel) =>
  SELF.has(rel) || hasSkippedSegment(rel) || rel.endsWith('.d.ts');
for (const { rel, file } of scanEntries(ROOT, isExempt)) {
  const sourceFile = tsSourceFile(rel, readFileSync(file, 'utf8'));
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

hits.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);

if (hits.length === 0) {
  log.info('check-logical-or-chains: clean');
} else {
  log.error('`||` chains longer than 5 operands found:');
  for (const hit of hits) {
    log.error(
      `  ${hit.file}:${hit.line} operands=${hit.operands} (max ${MAX_OPERANDS})`,
    );
  }
  process.exit(1);
}
