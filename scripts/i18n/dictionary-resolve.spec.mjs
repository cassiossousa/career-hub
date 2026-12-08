// Tests for scripts/i18n/dictionary-resolve.mjs - run with
// `node --test scripts/i18n/dictionary-resolve.spec.mjs`.
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
import { findDictionaryLiteral } from './dictionary-resolve.mjs';

function sourceOf(code) {
  return ts.createSourceFile('fixture.ts', code, ts.ScriptTarget.Latest, true);
}

test('findDictionaryLiteral resolves defineMessages-wrapped exports', () => {
  const sf = sourceOf(`
    const en = { nav: { home: 'Home' } };
    export default defineMessages(en);
  `);
  assert.notEqual(findDictionaryLiteral(sf), null);
});

test('falsification: literal callees named defineMessages do not resolve', () => {
  for (const callee of ['"defineMessages"', '`defineMessages`']) {
    const sf = sourceOf(`
      const en = { nav: { home: 'Home' } };
      export default ${callee}(en);
    `);
    assert.equal(findDictionaryLiteral(sf), null);
  }
});
