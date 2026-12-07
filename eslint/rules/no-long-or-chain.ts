// Port of the retired scripts/check-logical-or-chains.mjs gate: any maximal
// `||` chain with more than MAX_OR_OPERANDS flattened operands fails. ESLint
// drops paren nodes, so flattening nested `||` binaries reproduces the
// script's paren-unwrapping for free; `&&`/`??` parents bound the chain.

import type { Rule } from 'eslint';

const MAX_OR_OPERANDS = 5;

type LintNode = Rule.Node & { parent?: LintNode };

function isOrLogical(node: LintNode | null | undefined): boolean {
  return (
    node?.type === 'LogicalExpression' &&
    (node as unknown as { operator: string }).operator === '||'
  );
}

function flattenOr(node: LintNode, out: LintNode[]): void {
  if (isOrLogical(node)) {
    const expr = node as unknown as {
      left: LintNode;
      right: LintNode;
    };
    flattenOr(expr.left, out);
    flattenOr(expr.right, out);
  } else {
    out.push(node);
  }
}

const rule: Rule.RuleModule = {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'Disallow `||` fallback chains longer than 5 operands - long truthy/falsy cascades hide precedence and invite copy-paste drift.',
    },
    schema: [],
    messages: {
      tooManyOperands:
        '`||` chain has {{count}} operands (max {{max}}) - split the cascade into named steps.',
    },
  },
  create(context) {
    return {
      LogicalExpression(node) {
        const lintNode = node as LintNode;
        if (!isOrLogical(lintNode)) return;
        // Only maximal chains report: a `||` group nested inside `&&`, `??`,
        // or another `||` is counted by its outermost root instead.
        if (isOrLogical(lintNode.parent)) return;
        const operands: LintNode[] = [];
        flattenOr(lintNode, operands);
        if (operands.length > MAX_OR_OPERANDS) {
          context.report({
            node,
            messageId: 'tooManyOperands',
            data: { count: operands.length, max: MAX_OR_OPERANDS },
          });
        }
      },
    };
  },
};

export default rule;
