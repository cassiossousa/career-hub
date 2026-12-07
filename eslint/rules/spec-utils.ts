// Shared Linter harness for rule specs: RuleTester couples to a test
// framework, so specs drive Linter.verify directly through this helper.

import type { Rule } from 'eslint';
import { Linter } from 'eslint';

const linter = new Linter();

interface LintWithRuleOptions {
  filename?: string;
  ruleOptions?: object[];
}

export function lintWithRule(
  ruleName: string,
  rule: Rule.RuleModule,
  code: string,
  { filename, ruleOptions = [] }: LintWithRuleOptions = {},
): Linter.LintMessage[] {
  return linter.verify(
    code,
    [
      {
        // `**` (not `**/*`) is required: `**/*` does not match nested
        // paths in flat config, and filename rules need every file.
        files: ['**'],
        plugins: { 'career-hub': { rules: { [ruleName]: rule } } },
        rules: { [`career-hub/${ruleName}`]: ['error', ...ruleOptions] },
      },
    ],
    filename,
  );
}
