import rule from './no-lint-suppressions';
import { lintWithRule } from './spec-utils';

const RULE_ID = 'career-hub/no-lint-suppressions';

function lint(code: string, options: object[] = []) {
  return lintWithRule('no-lint-suppressions', rule, code, {
    ruleOptions: options,
  }).filter((m) => m.ruleId === RULE_ID);
}

describe('no-lint-suppressions', () => {
  it.each([
    '// eslint-disable-next-line no-console\nconst x = 1;',
    '/* eslint-disable */\nconst x = 1;',
    '// oxlint-disable\nconst x = 1;',
    '// biome-ignore lint: reason\nconst x = 1;',
    '// prettier-ignore\nconst x = 1;',
    '// @ts-ignore\nconst x = 1;',
    '// @ts-expect-error\nconst x = 1;',
    '// @ts-nocheck\nconst x = 1;',
    'const x = 1; /* eslint-disable-line */',
  ])('fails: %s', (code) => {
    const messages = lint(code);
    expect(messages.length).toBeGreaterThan(0);
    expect(messages[0]).toMatchObject({
      ruleId: RULE_ID,
      messageId: 'suppression',
    });
  });

  it.each([
    'const s = "eslint-disable @ts-ignore";',
    "const t = 'biome-ignore prettier-ignore';",
    '// a normal comment mentioning nothing banned',
    '/* eslint-enable */\nconst x = 1;',
    'const x = 1; // eslint-env browser',
  ])('passes: %s', (code) => {
    expect(lint(code)).toHaveLength(0);
  });

  it('allow removes named built-in patterns', () => {
    const options = [{ allow: ['@ts-expect-error', 'prettier-ignore'] }];
    expect(lint('// @ts-expect-error\nconst x = 1;', options)).toHaveLength(0);
    expect(lint('// prettier-ignore\nconst x = {};', options)).toHaveLength(0);
    expect(lint('// eslint-disable\nconst x = 1;', options)).toHaveLength(1);
    expect(lint('// @ts-ignore\nconst x = 1;', options)).toHaveLength(1);
  });

  it('extra adds literal substrings to the ban list', () => {
    const options = [{ extra: ['eslint-suppress', 'noqa'] }];
    expect(
      lint('// eslint-suppress no-console\nconst x = 1;', options),
    ).toHaveLength(1);
    expect(lint('// noqa: F401\nconst x = 1;', options)).toHaveLength(1);
    expect(lint('// eslint-disable\nconst x = 1;', options)).toHaveLength(1);
    expect(lint('// a normal comment\nconst x = 1;', options)).toHaveLength(0);
  });

  it('allow and extra combine; extra patterns are literal, not regex', () => {
    const options = [{ allow: ['eslint-disable'], extra: ['c++'] }];
    expect(lint('// eslint-disable\nconst x = 1;', options)).toHaveLength(0);
    expect(lint('// see c++ notes\nconst x = 1;', options)).toHaveLength(1);
    // 'c++' as a regex would be invalid/odd; as a literal it matches text.
    expect(lint('// c.+ anything\nconst x = 1;', options)).toHaveLength(0);
  });

  it('allowing every pattern disables the rule entirely', () => {
    const options = [
      {
        allow: [
          'eslint-disable',
          'oxlint-disable',
          'biome-ignore',
          'prettier-ignore',
          '@ts-ignore',
          '@ts-expect-error',
          '@ts-nocheck',
        ],
      },
    ];
    expect(lint('// eslint-disable\nconst x = 1;', options)).toHaveLength(0);
  });
});
