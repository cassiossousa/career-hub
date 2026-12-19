// Tests for scripts/mutation-surface.mjs - run with
// `node --test scripts/mutation-surface.spec.mjs`.
import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { emitsMutableCode, hasMutableStatements } from './mutation-surface.mjs';

test('hasMutableStatements rejects pure re-export barrels', () => {
  const barrel = [
    "export { A } from './a';",
    "export type { B } from './b';",
    "export * from './c';",
    '',
  ].join('\n');
  assert.equal(hasMutableStatements(barrel, 'index.ts'), false);
});

test('hasMutableStatements accepts imports mixed with real statements', () => {
  const module = [
    "import { x } from './x';",
    'export const y = x + 1;',
    'export { y };',
    '',
  ].join('\n');
  assert.equal(hasMutableStatements(module, 'mod.ts'), true);
});

test('hasMutableStatements accepts export-default and side-effect files', () => {
  assert.equal(hasMutableStatements('export default () => 1;', 'fn.ts'), true);
  assert.equal(hasMutableStatements('console.log(1);', 'fx.ts'), true);
});

test('emitsMutableCode reads the workspace file and fails open', () => {
  const uiRoot = fileURLToPath(new URL('../packages/ui', import.meta.url));
  // pdf/index.ts is a pure barrel - the case that broke the diff gate.
  assert.equal(emitsMutableCode(uiRoot, 'pdf/index.ts'), false);
  assert.equal(emitsMutableCode(uiRoot, 'pdf/contentTokens.ts'), true);
  assert.equal(emitsMutableCode(uiRoot, 'does/not/exist.ts'), true);
});
