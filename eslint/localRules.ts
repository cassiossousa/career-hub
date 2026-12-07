// Local ESLint rules replacing bespoke scripts/check-*.mjs gates whose
// checks are per-file AST/comment analyses. Registered as an inline plugin
// in eslint.config.ts - no external dependency, and RuleTester-free specs
// live in apps/job-tracker/src/test/eslintLocalRules.spec.ts.
//
// Both ports keep the exact semantics of the retired scripts (see git
// history): check-logical-or-chains.mjs counted flattened operands of each
// maximal `||` chain; check-lint-suppressions.mjs banned suppression
// comments. ESLint drops paren nodes, so flattening nested `||` binaries
// reproduces the script's paren-unwrapping for free.

import type { Rule } from 'eslint';

const MAX_OR_OPERANDS = 5;

// Same pattern set as the retired check-lint-suppressions.mjs. Comments
// only - strings cannot suppress a linter, so they are not flagged (the
// script's line regex could not tell the difference).
const SUPPRESSION =
  /eslint-disable|oxlint-disable|biome-ignore|prettier-ignore|@ts-ignore|@ts-expect-error|@ts-nocheck/;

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

const noLongOrChain: Rule.RuleModule = {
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

const noLintSuppressions: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Forbid lint/type suppression comments (eslint-disable, @ts-ignore, biome-ignore, ...) - fix the code instead of silencing rules.',
    },
    schema: [],
    messages: {
      suppression:
        'Suppression comment "{{match}}" is forbidden - fix the code, do not silence rules.',
    },
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          const match = SUPPRESSION.exec(comment.value);
          if (match) {
            context.report({
              loc: comment.loc,
              messageId: 'suppression',
              data: { match: match[0] },
            });
          }
        }
      },
    };
  },
};

export const localRules = {
  rules: {
    'no-long-or-chain': noLongOrChain,
    'no-lint-suppressions': noLintSuppressions,
  },
};

// Config fragments keep eslint.config.ts under its max-lines cap. Scope
// mirrors the retired scripts' SCAN_DIRS (apps, packages, scripts,
// orchestrators) restricted to lintable extensions.
const LOCAL_RULE_SCOPE = [
  'apps/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}',
  'packages/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}',
  'scripts/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}',
  'orchestrators/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}',
];

export const localRuleConfigs = [
  {
    files: LOCAL_RULE_SCOPE,
    rules: {
      'local/no-long-or-chain': 'error',
      'local/no-lint-suppressions': 'error',
    },
  },
];

export const envExampleRuleConfigs = [
  {
    // Undeclared env reads fail lint (plugin finds the nearest .env.example
    // per file); the reverse direction stays with check-environment-variables.
    files: [
      'apps/*/src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}',
      'apps/*/vite.config.ts',
    ],
    ignores: ['**/*.spec.*', '**/*.test.*'],
    rules: {
      'env-example/no-undeclared-env': 'error',
      'env-example/no-dynamic-env': 'warn',
    },
  },
];
