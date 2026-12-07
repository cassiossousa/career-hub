// Port of the retired scripts/check-lint-suppressions.mjs gate: the same
// seven-pattern ban, but scanned over AST comments instead of raw lines -
// string literals containing e.g. "eslint-disable" can no longer
// false-positive because they are not comments.

import type { Rule } from 'eslint';

// Same pattern set as the retired check-lint-suppressions.mjs.
const SUPPRESSION =
  /eslint-disable|oxlint-disable|biome-ignore|prettier-ignore|@ts-ignore|@ts-expect-error|@ts-nocheck/;

const rule: Rule.RuleModule = {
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
          if (match && comment.loc) {
            context.report({
              // Report at column -1 (displayed as 0): eslint-disable directives
              // suppress problems at or after their own position, so a report
              // anchored on the comment would be silenced by the very comment
              // it flags - including bare `/* eslint-disable */` and
              // `eslint-disable-line`, which disable every rule.
              loc: {
                start: { line: comment.loc.start.line, column: -1 },
                end: comment.loc.end,
              },
              messageId: 'suppression',
              data: { match: match[0] },
            });
          }
        }
      },
    };
  },
};

export default rule;
