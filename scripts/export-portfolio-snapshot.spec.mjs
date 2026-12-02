// Tests for scripts/export-portfolio-snapshot.mjs — run with
// `node --test scripts/export-portfolio-snapshot.spec.mjs`.
import assert from 'node:assert/strict';
import test from 'node:test';

import { assertCleanUnicode } from './export-portfolio-snapshot.mjs';

test('accepts clean Portuguese and English text', () => {
  assertCleanUnicode({
    name: 'Cássio dos Santos Sousa',
    city: 'São Paulo, Brasil',
    adjective: 'dinâmica',
    word: 'Ação e coração',
    bullet: 'Melhorei • métricas — com “aspas”',
    degree: 'Engenheiro de Software Sênior',
  });
});

test('accepts plain ASCII and nested structures', () => {
  assertCleanUnicode({ a: ['x', { b: 'y' }], n: 1, ok: true, none: null });
});

test('rejects UTF-8 read as cp1252 (Ã + continuation char)', () => {
  assert.throws(() => assertCleanUnicode({ name: 'CÃ¡ssio' }), /mojibake/);
});

test('rejects mojibake inside nested arrays and objects', () => {
  assert.throws(
    () => assertCleanUnicode({ doc: { exp: [{ text: 'ConstruÃ­d' }] } }),
    /mojibake.*exp\[0\]\.text/,
  );
});

test('rejects U+FFFD replacement characters', () => {
  assert.throws(() => assertCleanUnicode('Contribu�i'), /mojibake/);
});

test('reports the JSON path of the offending value', () => {
  assert.throws(
    () => assertCleanUnicode({ basics: { fullName: 'CÃ¡ssio' } }),
    /basics\.fullName/,
  );
});
