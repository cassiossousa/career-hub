// Tests for scripts/mutation-targets.mjs - run with
// `node --test scripts/mutation-targets.spec.mjs`.
// Covers the --shard machinery: parseShard validation, weight-balanced
// LPT partitioning, cost estimation tiers, and coreGlobs expansion
// honoring negations.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  coreUnits,
  estimateFileWeight,
  expandCoreFiles,
  logShardSummary,
  parseShard,
  partitionFiles,
  shardCoreTargets,
  shardFiles,
} from './mutation-targets.mjs';

const CORE_GLOBS = [
  'src/services/**',
  'src/types/**',
  'src/store/**',
  'src/i18n/dictionaries.ts',
  'src/i18n/interpolate.ts',
  'src/app/storage.ts',
  'src/app/routePaths.ts',
  '!src/**/*.spec.ts',
  '!src/**/*.spec.tsx',
  '!src/**/*.test.ts',
  '!src/**/*.test.tsx',
].join(',');

const JOB_TRACKER = { coreGlobs: CORE_GLOBS };
const JOB_TRACKER_DIR = 'apps/job-tracker';

test('parseShard accepts i/n and returns null for 1/1', () => {
  assert.deepEqual(parseShard('2/4'), { index: 2, total: 4 });
  assert.equal(parseShard('1/1'), null);
});

test('partitionFiles covers every file exactly once, deterministically', () => {
  const files = Array.from({ length: 10 }, (_, i) => `f${i}.ts`);
  const weightOf = (f) => files.indexOf(f) + 1;
  const bins = partitionFiles(files, 4, weightOf);
  assert.equal(bins.length, 4);
  assert.deepEqual(
    bins.flatMap((b) => b.files).toSorted(),
    [...files].toSorted(),
  );
  // Deterministic: same input, same partition.
  assert.deepEqual(
    partitionFiles(files, 4, weightOf).map((b) => b.files),
    bins.map((b) => b.files),
  );
  // LPT sanity: heaviest file (f9, weight 10) opens shard 1 alone-ish and
  // total loads stay within one max-weight of each other.
  const loads = bins.map((b) => b.load);
  assert.ok(Math.max(...loads) - Math.min(...loads) <= 10);
});

test('partitionFiles isolates a dominant file instead of round-robining it', () => {
  const files = ['heavy.ts', 'a.ts', 'b.ts', 'c.ts', 'd.ts'];
  const weights = {
    'heavy.ts': 100,
    'a.ts': 1,
    'b.ts': 1,
    'c.ts': 1,
    'd.ts': 1,
  };
  const bins = partitionFiles(files, 2, (f) => weights[f]);
  assert.deepEqual(bins[0].files, ['heavy.ts']);
  assert.deepEqual(bins[1].files, ['a.ts', 'b.ts', 'c.ts', 'd.ts']);
});

test('estimateFileWeight prefers the committed weight over estimates', () => {
  const entry = {
    files: { 'src/a.ts': 42 },
    meta: { mutantsPerLine: 0.5, coverTestsPerMutant: 2 },
  };
  assert.equal(estimateFileWeight('src/a.ts', entry, 100), 42);
});

test('estimateFileWeight falls back to LOC x density for unreported files', () => {
  const entry = {
    files: {},
    meta: { mutantsPerLine: 0.5, coverTestsPerMutant: 2 },
  };
  // 100 LOC * 0.5 mutants/line * (1 + 2 covering spec tests) = 150
  assert.equal(estimateFileWeight('src/new.ts', entry, 100), 150);
});

test('estimateFileWeight prefers measured weightPerLine over proxy density', () => {
  const entry = {
    files: {},
    meta: {
      weightPerLine: 250,
      mutantsPerLine: 0.5,
      coverTestsPerMutant: 2,
    },
  };
  // 100 LOC * 250 measured weight/line = 25000 - the proxy formula would
  // give 150, so this only passes when weightPerLine wins.
  assert.equal(estimateFileWeight('src/new.ts', entry, 100), 25000);
});

test('estimateFileWeight degrades to LOC, then 1, with no weights at all', () => {
  const UNWEIGHTED = 'src/unweighted.ts';
  assert.equal(estimateFileWeight(UNWEIGHTED, undefined, 30), 30);
  assert.equal(estimateFileWeight(UNWEIGHTED, undefined, 0), 1);
  assert.equal(estimateFileWeight(UNWEIGHTED, { files: {} }, 0), 1);
});

test('shardFiles partitions the real core surface without loss', () => {
  const files = expandCoreFiles(JOB_TRACKER_DIR, JOB_TRACKER);
  const union = [1, 2, 3, 4].flatMap((i) =>
    shardFiles(files, { index: i, total: 4 }, JOB_TRACKER_DIR),
  );
  assert.deepEqual([...union].toSorted(), files);
});

test('logShardSummary logs one balanced line per shard', () => {
  const files = expandCoreFiles(JOB_TRACKER_DIR, JOB_TRACKER);
  const lines = [];
  logShardSummary(
    { info: (msg) => lines.push(msg) },
    files,
    4,
    JOB_TRACKER_DIR,
  );
  assert.equal(lines.length, 4);
  for (const [i, line] of lines.entries()) {
    assert.match(line, new RegExp(`shard ${i + 1}/4: \\d+ files`));
    assert.match(line, /est\. weight \d+/);
  }
  const fileCounts = lines.map((l) => Number(/(\d+) files/.exec(l)[1]));
  assert.equal(
    fileCounts.reduce((a, b) => a + b, 0),
    files.length,
  );
});

test('expandCoreFiles returns sorted ts files with no spec/test/d.ts leaks', () => {
  const files = expandCoreFiles(JOB_TRACKER_DIR, JOB_TRACKER);
  assert.ok(
    files.length > 50,
    `expected a real core surface, got ${files.length}`,
  );
  assert.ok(files.every((f) => f.endsWith('.ts') || f.endsWith('.tsx')));
  assert.ok(files.every((f) => !/\.(spec|test)\.(ts|tsx)$/.test(f)));
  assert.ok(files.every((f) => !f.endsWith('.d.ts')));
  assert.deepEqual(files, [...files].toSorted());
});

// --- coreUnits: sub-file mutation ranges for heavy files ---

const RANGED = 'src/big.ts';
const PLAIN = 'src/plain.ts';

function rangedEntry(overrides = {}) {
  return {
    files: { [RANGED]: 100, [PLAIN]: 7 },
    ranges: {
      [RANGED]: {
        lines: 200,
        parts: [
          { startLine: 1, startCol: 0, endLine: 100, endCol: 12, weight: 40 },
          {
            startLine: 100,
            startCol: 12,
            endLine: 200,
            endCol: null,
            weight: 60,
          },
        ],
      },
    },
    meta: { mutantsPerLine: 0.5, coverTestsPerMutant: 2 },
    ...overrides,
  };
}

const locOfFiles = (rel) => (rel === RANGED ? 200 : rel === PLAIN ? 50 : 0);

test('coreUnits expands ranged files into rel:sL:sC-eL:eC targets', () => {
  const units = coreUnits([RANGED, PLAIN], rangedEntry(), locOfFiles);
  assert.deepEqual(
    units.map((u) => u.target),
    [`${RANGED}:1:0-100:12`, `${RANGED}:100:12-200`, PLAIN],
  );
  assert.deepEqual(
    units.map((u) => u.weight),
    [40, 60, 7],
  );
});

test('coreUnits drops parts beyond current LOC and extends the last part to EOF', () => {
  const shrunk = rangedEntry();
  // Give part[1] a concrete end so part[2] tiles onto it.
  shrunk.ranges[RANGED].parts[1].endCol = 12;
  shrunk.ranges[RANGED].parts.push({
    startLine: 200,
    startCol: 12,
    endLine: 300,
    endCol: null,
    weight: 10,
  });
  const units = coreUnits([RANGED], shrunk, () => 250);
  assert.deepEqual(
    units.map((u) => u.target),
    [`${RANGED}:1:0-100:12`, `${RANGED}:100:12-200:12`, `${RANGED}:200:12-250`],
  );
});

const MALFORMED_RANGES = [
  // tiling gap - mutants between parts would be silently dropped
  {
    lines: 200,
    parts: [
      { startLine: 1, startCol: 0, endLine: 100, endCol: 12, weight: 40 },
      { startLine: 150, startCol: 0, endLine: 200, endCol: null, weight: 60 },
    ],
  },
  // first part does not start at 1:0
  {
    lines: 200,
    parts: [
      { startLine: 50, startCol: 0, endLine: 100, endCol: 12, weight: 40 },
      { startLine: 100, startCol: 12, endLine: 200, endCol: null, weight: 60 },
    ],
  },
  // non-finite weight
  {
    lines: 200,
    parts: [
      {
        startLine: 1,
        startCol: 0,
        endLine: 100,
        endCol: 12,
        weight: Number.NaN,
      },
      { startLine: 100, startCol: 12, endLine: 200, endCol: null, weight: 60 },
    ],
  },
  // last part carries a concrete endCol instead of the EOF marker
  {
    lines: 200,
    parts: [
      { startLine: 1, startCol: 0, endLine: 100, endCol: 12, weight: 40 },
      { startLine: 100, startCol: 12, endLine: 200, endCol: 30, weight: 60 },
    ],
  },
];

test('coreUnits falls back to the whole file when ranges are malformed', () => {
  for (const ranges of MALFORMED_RANGES) {
    const entry = rangedEntry({ ranges: { [RANGED]: ranges } });
    const units = coreUnits([RANGED], entry, locOfFiles);
    assert.deepEqual(
      units.map((u) => u.target),
      [RANGED],
      `expected whole-file fallback for ${JSON.stringify(ranges)}`,
    );
  }
});

test('coreUnits falls back when the file emits no runtime code', () => {
  const units = coreUnits([RANGED], rangedEntry(), () => 0);
  assert.deepEqual(
    units.map((u) => u.target),
    [RANGED],
  );
});

test('coreUnits trusts ranged entries whose source hash still matches', () => {
  const entry = rangedEntry();
  entry.ranges[RANGED].hash = 'abc123';
  const units = coreUnits([RANGED], entry, locOfFiles, () => 'abc123');
  assert.equal(units.length, 2);
});

test('coreUnits falls back to the whole file when the source drifted', () => {
  const entry = rangedEntry();
  entry.ranges[RANGED].hash = 'abc123';
  for (const hashOf of [() => 'different', () => null]) {
    const units = coreUnits([RANGED], entry, locOfFiles, hashOf);
    assert.deepEqual(
      units.map((u) => u.target),
      [RANGED],
      'drifted or unverifiable ranges must not emit stale boundaries',
    );
  }
});

// --mutate syntax: file | file:startLine:startCol-endLine[:endCol]
const RANGE_TARGET_RE = /^(.*):(\d+):(\d+)-(\d+)(?::(\d+))?$/;

function recordTarget(seen, files, target) {
  const match = RANGE_TARGET_RE.exec(target);
  const file = match === null ? target : match[1];
  assert.ok(files.includes(file), `${file} not in core surface`);
  if (match === null) {
    assert.ok(!seen.has(file), `${file} both whole and ranged`);
    seen.set(file, 'whole');
    return;
  }
  const list = seen.get(file) ?? [];
  list.push({
    startLine: Number(match[2]),
    startCol: Number(match[3]),
    endLine: Number(match[4]),
    endCol: match[5] === undefined ? null : Number(match[5]),
  });
  seen.set(file, list);
}

function assertPartsTile(parts, file) {
  const sorted = parts.toSorted(
    (a, b) => a.startLine - b.startLine || a.startCol - b.startCol,
  );
  assert.equal(sorted[0].startLine, 1, file);
  assert.equal(sorted[0].startCol, 0, file);
  assert.equal(sorted.at(-1).endCol, null, file);
  for (const [i, p] of sorted.entries()) {
    if (i === 0) continue;
    const prev = sorted[i - 1];
    assert.equal(p.startLine, prev.endLine, file);
    assert.equal(p.startCol, prev.endCol, file);
  }
}

test('shardCoreTargets covers every core file exactly once as mutate targets', () => {
  const files = expandCoreFiles(JOB_TRACKER_DIR, JOB_TRACKER);
  const seen = new Map(); // file -> 'whole' | [{startLine,startCol,endLine,endCol}]
  for (const i of [1, 2, 3, 4]) {
    for (const target of shardCoreTargets(
      files,
      { index: i, total: 4 },
      JOB_TRACKER_DIR,
    )) {
      recordTarget(seen, files, target);
    }
  }
  // Every file is covered: either whole, or by parts tiling from 1:0 with
  // shared boundary positions and an EOF-terminated last part.
  for (const file of files) {
    const coverage = seen.get(file);
    assert.ok(coverage !== undefined, `${file} missing from all shards`);
    if (coverage !== 'whole') assertPartsTile(coverage, file);
  }
});
