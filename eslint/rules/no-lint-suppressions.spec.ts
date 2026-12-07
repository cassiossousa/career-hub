import { Linter } from 'eslint';
import rule from './no-lint-suppressions';

const linter = new Linter();

function lint(code: string) {
  return linter
    .verify(code, [
      {
        plugins: {
          'career-hub': { rules: { 'no-lint-suppressions': rule } },
        },
        rules: { 'career-hub/no-lint-suppressions': 'error' },
      },
    ])
    .filter((m) => m.ruleId === 'career-hub/no-lint-suppressions');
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
      ruleId: 'career-hub/no-lint-suppressions',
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
});
