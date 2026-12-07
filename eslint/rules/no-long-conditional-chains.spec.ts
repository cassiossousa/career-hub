import rule from './no-long-conditional-chains';
import { lintWithRule } from './spec-utils';

const RULE_ID = 'career-hub/no-long-conditional-chains';

function lint(code: string, options: object[] = []) {
  return lintWithRule('no-long-conditional-chains', rule, code, {
    ruleOptions: options,
  }).filter((m) => m.ruleId === RULE_ID);
}

describe('no-long-conditional-chains', () => {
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
      ruleId: RULE_ID,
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

  it('honors a custom maxOperands option', () => {
    const code = 'const x = a || b || c || d || e;';
    expect(lint(code, [{ maxOperands: 3 }])).toHaveLength(1);
    expect(lint(code, [{ maxOperands: 5 }])).toHaveLength(0);
    expect(lint('const x = a || b;', [{ maxOperands: 1 }])).toHaveLength(1);
  });

  it.each([0, -2, 1.5, 'three'])(
    'rejects invalid maxOperands %p at config validation',
    (maxOperands) => {
      expect(() =>
        lintWithRule('no-long-conditional-chains', rule, 'const x = a || b;', {
          ruleOptions: [{ maxOperands }],
        }),
      ).toThrow();
    },
  );
});
