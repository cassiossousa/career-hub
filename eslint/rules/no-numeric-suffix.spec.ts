import path from 'node:path';
import type { Rule } from 'eslint';
import rule from './no-numeric-suffix';
import { lintWithRule } from './spec-utils';

const RULE_ID = 'career-hub/no-numeric-suffix';

function lint(
  filename: string,
  code = 'export const x = 1;\n',
  allow: string[] = [],
  allowPatterns: string[] = [],
) {
  return lintWithRule('no-numeric-suffix', rule, code, {
    filename,
    ruleOptions: [{ allow, allowPatterns }],
  }).filter((m) => m.ruleId === RULE_ID);
}

describe('no-numeric-suffix', () => {
  it.each([
    'apps/job-tracker/src/jobsBatch1.ts',
    'apps/job-tracker/src/foo1.spec.ts',
    'apps/x/data.2024.json',
    'apps/x/v2/helpers.ts',
    'scripts/v3/run.mjs',
    'docs/guide2.md',
  ])('fails: %s', (filename) => {
    const messages = lint(filename);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({
      ruleId: RULE_ID,
      messageId: 'numericSuffix',
    });
  });

  it.each([
    'apps/job-tracker/src/jobsBatch.ts',
    'apps/job-tracker/src/i18n/index.ts',
    'apps/job-tracker/src/vite.config.ts',
    'packages/ui/src/components/Button.tsx',
    'scripts/check-tree.mjs',
  ])('passes: %s', (filename) => {
    expect(lint(filename)).toHaveLength(0);
  });

  it('honors exact-path allowlist entries', () => {
    expect(
      lint('.devin/hooks.v1.json', '', ['.devin/hooks.v1.json']),
    ).toHaveLength(0);
    expect(
      lint('.devin/hooks.v1.json', '', ['.devin/other.json']),
    ).toHaveLength(1);
  });

  it('honors dir/ prefix allowlist entries', () => {
    const allow = ['.agents/hills/'];
    expect(
      lint('.agents/hills/baseline-2026-12-02.md', '', allow),
    ).toHaveLength(0);
    expect(
      lint('.agents/hills/loops/2026-12-02-loop-1.md', '', allow),
    ).toHaveLength(0);
    expect(lint('.agents/skills/foo1.md', '', allow)).toHaveLength(1);
  });

  it('allowPatterns exempts matching dot-parts only', () => {
    const patterns = ['^v\\d+$', '^\\d{4}$'];
    expect(lint('apps/x/hooks.v1.json', '', [], patterns)).toHaveLength(0);
    expect(lint('apps/x/data.2024.json', '', [], patterns)).toHaveLength(0);
    // v2 itself matches ^v\d+$ - version-looking dir names are allowed too.
    expect(lint('apps/x/v2/helpers.ts', '', [], patterns)).toHaveLength(0);
    // Other numeric parts in the same path still fail.
    expect(lint('apps/x/dir3/helpers.ts', '', [], patterns)).toHaveLength(1);
    expect(lint('apps/x/jobsBatch1.ts', '', [], patterns)).toHaveLength(1);
    // Without the option the same names fail.
    expect(lint('apps/x/hooks.v1.json')).toHaveLength(1);
  });

  it('reports the offending segment and repo-relative path', () => {
    const messages = lint('apps/x/v2/jobsBatch1.ts');
    expect(messages).toHaveLength(1);
    expect(messages[0]?.message).toContain('v2');
    expect(messages[0]?.message).toContain('apps/x/v2/jobsBatch1.ts');
  });

  it('skips files outside the lint cwd', () => {
    const outside = path.join(
      path.parse(process.cwd()).root,
      'tmp9',
      'foo1.ts',
    );
    expect(lint(outside)).toHaveLength(0);
  });

  it('treats a bare error severity as no options', () => {
    const messages = lintWithRule(
      'no-numeric-suffix',
      rule,
      'export const x = 1;\n',
      { filename: 'apps/x/jobsBatch1.ts' },
    ).filter((m) => m.ruleId === RULE_ID);
    expect(messages).toHaveLength(1);
    // No filename at all still lints cleanly under the '<input>' default.
    expect(
      lintWithRule('no-numeric-suffix', rule, 'export const x = 1;\n'),
    ).toEqual([]);
  });
});

// Linter.verify always populates physicalFilename/cwd and flat-config
// matching keeps out-of-cwd paths from reaching the rule, so the
// defensive fallbacks in repoRelativePath are exercised through a stub
// context instead.
function runWithContext(context: {
  filename?: string;
  physicalFilename?: string | undefined;
  cwd?: string | undefined;
}) {
  const report = jest.fn();
  const listener = rule.create({
    options: [],
    filename: context.filename ?? 'apps/x/file.ts',
    physicalFilename: context.physicalFilename,
    cwd: context.cwd,
    report,
  } as unknown as Rule.RuleContext);
  listener.Program?.({} as never);
  return report.mock.calls.map(([arg]) => arg);
}

describe('no-numeric-suffix context fallbacks', () => {
  it('falls back to filename and process.cwd when physicalFilename/cwd are absent', () => {
    const calls = runWithContext({
      filename: 'apps/x/jobsBatch1.ts',
      physicalFilename: undefined,
      cwd: undefined,
    });
    expect(calls).toHaveLength(1);
  });

  it('returns null for paths outside the lint cwd', () => {
    const root = path.parse(process.cwd()).root;
    const calls = runWithContext({
      cwd: path.join(root, 'lint-cwd', 'nested'),
      filename: path.join(root, 'lint-cwd', 'foo1.ts'),
      physicalFilename: path.join(root, 'lint-cwd', 'foo1.ts'),
    });
    expect(calls).toHaveLength(0);
  });
});
