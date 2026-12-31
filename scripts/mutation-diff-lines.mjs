/**
 * Changed-line mutation ranges for the diff gate - the Google model:
 * mutate only what the diff touched, not the whole file. `git diff -U0`
 * hunks give new-side line spans; each becomes a Stryker
 * `file:startLine:0-endLine` mutate target (endCol omitted = whole last
 * line). Mutants spanning outside a range are not generated, which is
 * the accepted trade-off: a change gates the mutants on its own lines.
 *
 * Also home to the range-target parser the per-file floor gate shares:
 * Stryker's own MUTATION_RANGE_REGEX shape (`path:from-to`).
 */

// A +/- line counts as code unless its trimmed content is empty or starts
// a comment (`//`, `/*`, `*`). Code lines inside block comments never
// start with `*` in this codebase's prettier style, and a real code line
// can never start with `//` or `/*`, so the filter only ever skips true
// comment-only diffs.
const COMMENT_LINE = /^\s*(?:\/\/|\/\*|\*)/;
const DIFF_CODE_LINE = /^[+-](?!\+\+|--)/;
const HUNK_HEADER = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/;

export function isCodeDiffLine(line) {
  if (!DIFF_CODE_LINE.test(line)) return false;
  const content = line.slice(1);
  return content.trim() !== '' && !COMMENT_LINE.test(content);
}

function hunkBlocks(lines) {
  const blocks = [];
  let current = null;
  for (const line of lines) {
    const header = HUNK_HEADER.exec(line);
    if (header !== null) {
      if (current !== null) blocks.push(current);
      current = { header, body: [] };
    } else if (current !== null) {
      current.body.push(line);
    }
  }
  if (current !== null) blocks.push(current);
  return blocks;
}

function blockRange(block) {
  const start = Number(block.header[1]);
  const count = block.header[2] === undefined ? 1 : Number(block.header[2]);
  if (count === 0) return null; // pure deletion: no new lines to mutate
  const hasCode = block.body.some(
    (line) => line.startsWith('+') && isCodeDiffLine(line),
  );
  return hasCode ? { start, end: start + count - 1 } : null;
}

/**
 * New-side line ranges of hunks that contain at least one code line.
 * Input is `git diff --unified=0` text for ONE file. Pure-deletion hunks
 * (newCount 0) emit no range - there are no new lines to mutate, and
 * mutants on surviving context lines are the accepted blind spot.
 */
export function changedLineRanges(diffText) {
  return hunkBlocks(diffText.split(/\r?\n/))
    .map(blockRange)
    .filter((range) => range !== null);
}

// Hunks within MERGE_GAP unchanged lines collapse into one range - two
// edits in the same small function should gate the mutants between them,
// not just the edited lines themselves.
const MERGE_GAP = 5;

export function mergeLineRanges(ranges) {
  const merged = [];
  for (const r of ranges.toSorted((a, b) => a.start - b.start)) {
    const last = merged[merged.length - 1];
    if (last !== undefined && r.start <= last.end + MERGE_GAP + 1) {
      last.end = Math.max(last.end, r.end);
    } else {
      merged.push({ ...r });
    }
  }
  return merged;
}

/** Stryker mutate target for one whole-line range: `rel:12:0-20`. */
export function rangeTarget(rel, range) {
  return `${rel}:${range.start}:0-${range.end}`;
}

// Lazy path group like Stryker's own MUTATION_RANGE_REGEX - a greedy `.*`
// would swallow `:12` into the path and misparse `file.ts:12:0-20`.
const RANGE_TARGET = /^(.*?):(\d+)(?::(\d+))?-(\d+)(?::(\d+))?$/;

/**
 * Splits a `path:l:c-l[:c]` mutate target into its file path and 1-indexed
 * line bounds. Columns default like Stryker's: startCol 0, endCol = whole
 * end line. Returns null for plain file targets.
 */
export function splitRangeTarget(target) {
  const match = RANGE_TARGET.exec(target);
  if (match === null) return null;
  const [, path, startLine, startCol, endLine, endCol] = match;
  if (Number(endLine) < Number(startLine)) return null;
  return {
    path,
    range: {
      startLine: Number(startLine),
      startCol: startCol === undefined ? 0 : Number(startCol),
      endLine: Number(endLine),
      endCol: endCol === undefined ? null : Number(endCol),
    },
  };
}

function afterRangeStart(pos, range) {
  return (
    pos.line > range.startLine ||
    (pos.line === range.startLine && pos.column >= range.startCol)
  );
}

function beforeRangeEnd(pos, range) {
  if (range.endCol === null) return pos.line <= range.endLine;
  return (
    pos.line < range.endLine ||
    (pos.line === range.endLine && pos.column <= range.endCol)
  );
}

/**
 * Stryker only generates mutants fully inside a range; the floor gate
 * applies the same containment to the report's 1-indexed line /
 * 0-indexed column locations. A null endCol means the whole end line.
 */
export function mutantInRange(mutant, range) {
  const location = mutant?.location;
  if (location?.start === undefined || location.end === undefined) {
    return false;
  }
  return (
    afterRangeStart(location.start, range) &&
    beforeRangeEnd(location.end, range)
  );
}
