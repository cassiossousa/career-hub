import { Linter } from 'eslint';
import rule from './no-long-or-chain';

const linter = new Linter();

function lint(code: string) {
  return linter.verify(code, [
    {
      plugins: { 'career-hub': { rules: { 'no-long-or-chain': rule } } },
      rules: { 'career-hub/no-long-or-chain': 'error' },
    },
  ]);
}

describe('no-long-or-chain', () => {
  it.each([
    ['const x = a || b;', 2],
    ['const x = a || b || c || d || e;', 5],
    ['const x = (a && b) || (c && d) || (e && f);', 3],
    ['const x = a ?? b ?? c ?? d ?? e ?? f;', 6],
    ['f(a || b || c || d || e);', 5],
  ])('passes: %s', (code) => {
    expect(lint(code)).toHaveLength(0);
  });

  it.each([
    ['const x = a || b || c || d || e || f;', 6],
    ['const x = a || (b || c) || d || e || f;', 6],
    ['const x = a && (b || c || d || e || f || g);', 6],
    ['const x = a || (b && c) || d || e || f || g;', 6],
  ])('fails: %s', (code, count) => {
    const messages = lint(code);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({
      ruleId: 'career-hub/no-long-or-chain',
      messageId: 'tooManyOperands',
    });
    expect(messages[0]?.message).toContain(`has ${count} operands`);
  });

  it('reports each maximal chain independently', () => {
    const messages = lint(
      'const x = a || b || c || d || e || f;\n' +
        'const y = p || q || r || s || t || u;\n',
    );
    expect(messages).toHaveLength(2);
  });

  it('does not double-report nested || inside a reported chain', () => {
    const messages = lint('const x = (a || b) || c || d || e || f || g;');
    expect(messages).toHaveLength(1);
  });
});
