// Tests for scripts/mutation-diff-lines.mjs - run with
// `node --test scripts/mutation-diff-lines.spec.mjs`.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  changedLineRanges,
  isCodeDiffLine,
  mergeLineRanges,
  mutantInRange,
  rangeTarget,
  splitRangeTarget,
} from './mutation-diff-lines.mjs';

test('isCodeDiffLine: code added lines count, comments and removals do not', () => {
  assert.equal(isCodeDiffLine('+const x = 1;'), true);
  assert.equal(isCodeDiffLine('+  // a comment'), false);
  assert.equal(isCodeDiffLine('+ * block comment'), false);
  assert.equal(isCodeDiffLine('+'), false);
  assert.equal(isCodeDiffLine('-const x = 1;'), true);
  assert.equal(isCodeDiffLine(' const x = 1;'), false);
  assert.equal(isCodeDiffLine('+++ b/file.ts'), false);
});

const DIFF = [
  'diff --git a/f.ts b/f.ts',
  '@@ -10,0 +11,2 @@',
  '+const a = 1;',
  '+const b = 2;',
  '@@ -20 +25 @@',
  '-old()',
  '+newCall()',
  '@@ -40 +41,0 @@',
  '-deleted()',
  '@@ -60 +70,3 @@',
  '+// only a comment',
  '+another();',
  ' trailing',
].join('\n');

test('changedLineRanges: emits new-side spans for code hunks only', () => {
  assert.deepEqual(changedLineRanges(DIFF), [
    { start: 11, end: 12 },
    { start: 25, end: 25 },
    { start: 70, end: 72 },
  ]);
});

test('changedLineRanges: comment-only hunks produce no range', () => {
  const diff = ['@@ -5 +5 @@', '+// note', '+/* x */'].join('\n');
  assert.deepEqual(changedLineRanges(diff), []);
});

test('mergeLineRanges: merges hunks within the gap, keeps distant ones', () => {
  const merged = mergeLineRanges([
    { start: 10, end: 12 },
    { start: 16, end: 18 }, // 3 unchanged lines between -> merge
    { start: 40, end: 41 }, // far -> separate
    { start: 30, end: 31 }, // unsorted input still merges in order
  ]);
  assert.deepEqual(merged, [
    { start: 10, end: 18 },
    { start: 30, end: 31 },
    { start: 40, end: 41 },
  ]);
});

test('rangeTarget: emits Stryker whole-line range syntax', () => {
  assert.equal(
    rangeTarget('src/a.ts', { start: 12, end: 20 }),
    'src/a.ts:12:0-20',
  );
});

test('splitRangeTarget: parses path and bounds, null for plain files', () => {
  assert.deepEqual(splitRangeTarget('src/a.ts:12:0-20'), {
    path: 'src/a.ts',
    range: { startLine: 12, startCol: 0, endLine: 20, endCol: null },
  });
  assert.deepEqual(splitRangeTarget('src/a.ts:5:3-9:7'), {
    path: 'src/a.ts',
    range: { startLine: 5, startCol: 3, endLine: 9, endCol: 7 },
  });
  assert.equal(splitRangeTarget('src/a.ts'), null);
  assert.equal(splitRangeTarget('src/a.ts:20-10'), null);
});

function located(status, startLine, endLine) {
  return {
    status,
    location: {
      start: { line: startLine, column: 0 },
      end: { line: endLine, column: 5 },
    },
  };
}

test('mutantInRange: containment matches Stryker fully-inside semantics', () => {
  const range = { startLine: 10, startCol: 0, endLine: 20, endCol: null };
  assert.equal(mutantInRange(located('Killed', 10, 20), range), true);
  assert.equal(mutantInRange(located('Killed', 11, 15), range), true);
  assert.equal(mutantInRange(located('Killed', 9, 15), range), false);
  assert.equal(mutantInRange(located('Killed', 15, 21), range), false);
  assert.equal(mutantInRange({ status: 'Killed' }, range), false);
});
