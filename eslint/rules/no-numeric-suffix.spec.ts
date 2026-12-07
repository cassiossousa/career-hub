import path from 'node:path';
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
});
