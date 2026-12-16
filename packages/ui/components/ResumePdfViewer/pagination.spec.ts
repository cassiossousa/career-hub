import {
  PAGE_BLOCK_GAP_PX,
  type PageUnit,
  packPageUnits,
  rowPackedEntryMetrics,
} from './pagination';

function block(height: number): PageUnit {
  return { kind: 'block', height };
}
function head(section: number, height = 40): PageUnit {
  return { kind: 'head', height, section };
}
function entry(
  section: number,
  index: number,
  height = 60,
  entryGap = 16,
): PageUnit {
  return { kind: 'entry', height, section, entry: index, entryGap };
}

function twoSectionUnits(): PageUnit[] {
  return [
    head(0, 40),
    entry(0, 0, 100, 16),
    entry(0, 1, 100, 16),
    head(1, 40),
    entry(1, 0, 100, 8),
  ];
}

describe('packPageUnits packing', () => {
  it('returns a single page when everything fits', () => {
    const units = [block(100), head(0), entry(0, 0), block(50)];
    expect(packPageUnits(units, 1000)).toEqual([[0, 1, 2, 3]]);
  });

  it('packs blocks with the top-level gap between them', () => {
    // capacity 200: block(100) + gap24 + block(60) = 184 fits; +gap24+block(60)=268 no
    const units = [block(100), block(60), block(60)];
    expect(packPageUnits(units, 200)).toEqual([[0, 1], [2]]);
  });

  it('flows section entries across pages and continues bare', () => {
    const units = [
      block(900), // fills most of page 1 (capacity 1000)
      head(0, 40),
      entry(0, 0, 100),
      entry(0, 1, 100),
      entry(0, 2, 100),
    ];
    // page1: block(900). head+firstEntry = 40+24? head is not page-first here:
    // head cost = 40 + 24 gap + 100 entry = 164 > 100 remaining -> new page.
    // page2: head(40) + entry(100) + gap16 + entry(100) = 256; +entry = 372 > 1000? no, fits.
    expect(packPageUnits(units, 1000)).toEqual([[0], [1, 2, 3, 4]]);
  });

  it('bonds a section head to its first entry', () => {
    const units = [block(960), head(0, 40), entry(0, 0, 60)];
    // head+entry needs 40+24+60=124 > 40 remaining -> both move to page 2
    expect(packPageUnits(units, 1000)).toEqual([[0], [1, 2]]);
  });

  it('keeps head and first entry together even when they overflow', () => {
    const units = [head(0, 900), entry(0, 0, 900)];
    // capacity 1000: head(900) placed; entry cost 900 > 100 remaining,
    // but bonded -> stays on the same (overflowing) page.
    expect(packPageUnits(units, 1000)).toEqual([[0, 1]]);
  });

  it('charges the entry gap only between consecutive same-section entries', () => {
    const units = twoSectionUnits();
    // page capacity 400: head40 + e100 + gap16 + e100 = 256; +head1(24+40)+e1(8? no-entry after head gap 0 -> 100) = 420 > 400 -> page2
    // Wait: head(1) gap = PAGE_BLOCK_GAP 24 + 40 = 64; entry(1,0) gap 0 +100 -> total page1 would be 256+164=420 >400 -> split.
    expect(packPageUnits(units, 400)).toEqual([
      [0, 1, 2],
      [3, 4],
    ]);
  });
});

describe('packPageUnits edge cases', () => {
  it('treats a non-fitting lone unit as its own overflowing page', () => {
    const units = [block(2000)];
    expect(packPageUnits(units, 500)).toEqual([[0]]);
  });

  it('returns all units on one page when capacity is unknown', () => {
    const units = [block(10), block(10)];
    expect(packPageUnits(units, 0)).toEqual([[0, 1]]);
  });

  it('returns no pages for empty input', () => {
    expect(packPageUnits([], 500)).toEqual([]);
    expect(packPageUnits([], 0)).toEqual([]);
  });

  it('skips holes in sparse unit arrays', () => {
    // Sparse arrays can occur if a measurement pass drops a wrapper; the
    // packer must not crash or misalign the surviving indices.
    const units: PageUnit[] = [];
    units[0] = block(10);
    units[2] = block(10);
    expect(packPageUnits(units, 1000)).toEqual([[0, 2]]);
  });

  it('charges no gap for an entry without an entryGap', () => {
    const units: PageUnit[] = [
      head(0, 40),
      entry(0, 0, 100, 16),
      { kind: 'entry', height: 100, section: 0, entry: 1 },
    ];
    // head40 + e100 + e100 (gap falls back to 0) = 240 fits in 250;
    // with the default 16px gap it would be 256 and split.
    expect(packPageUnits(units, 250)).toEqual([[0, 1, 2]]);
  });

  it('uses the documented block gap constant', () => {
    expect(PAGE_BLOCK_GAP_PX).toBe(24);
  });

  it('packs a unit that lands exactly on the capacity', () => {
    // used 100 + gap 24 + height 76 = 200 == capacity: not an overflow.
    expect(packPageUnits([block(100), block(76)], 200)).toEqual([[0, 1]]);
  });

  it('charges no entry gap when the previous unit is another section', () => {
    const units = [head(0, 40), entry(0, 0, 100, 16), entry(1, 0, 100, 16)];
    // 40 + 100 + 100 = 240 fits 250 only while the cross-section gap is 0.
    expect(packPageUnits(units, 250)).toEqual([[0, 1, 2]]);
  });

  it('charges the full entry gap between consecutive same-section entries', () => {
    const units = twoSectionUnits();
    // 256 used + head fit 164 = 420: splits at 410 only if the 16px gap
    // between the two section-0 entries was actually charged.
    expect(packPageUnits(units, 410)).toEqual([
      [0, 1, 2],
      [3, 4],
    ]);
  });

  it('lets an entry wrap when the preceding head belongs to another section', () => {
    const units = [head(0, 500), entry(1, 0, 600, 16)];
    // head 500 + entry 600 overflows 1000; different sections mean the
    // entry is not bonded to the head and wraps to page 2.
    expect(packPageUnits(units, 1000)).toEqual([[0], [1]]);
  });

  it('lets an entry wrap when the previous unit is an entry, not a head', () => {
    const units = [head(0, 40), entry(0, 0, 50, 16), entry(0, 1, 950, 16)];
    // 40 + 50 + (16 + 950) = 1056 overflows; only a head bonds, so the
    // second entry wraps.
    expect(packPageUnits(units, 1000)).toEqual([[0, 1], [2]]);
  });

  it('does not count a following head as a bonded first entry', () => {
    const units = [block(900), head(0, 40), head(1, 40), entry(1, 0, 50, 16)];
    // head(0)'s lookahead sees a head, not an entry: its fit stays 64 and
    // it remains on page 1 (900 + 64 = 964).
    expect(packPageUnits(units, 1000)).toEqual([
      [0, 1],
      [2, 3],
    ]);
  });

  it('does not bond a head to a first entry of another section', () => {
    const units = [block(900), head(0, 40), entry(1, 0, 50, 16)];
    // head(0) fit is 64 -> 964 on page 1; the foreign-section entry is
    // unbonded and overflows into page 2.
    expect(packPageUnits(units, 1000)).toEqual([[0, 1], [2]]);
  });
});

describe('rowPackedEntryMetrics', () => {
  it('charges each single-column entry its own height and gap', () => {
    expect(rowPackedEntryMetrics([100, 80], 1, 16)).toEqual([
      { height: 100, entryGap: 16 },
      { height: 80, entryGap: 16 },
    ]);
  });

  it('charges a two-column row once, on its first entry', () => {
    // Grid items in one row share the row height; charging it per entry
    // would double-count and break pages early.
    expect(rowPackedEntryMetrics([120, 120, 90, 90], 2, 16)).toEqual([
      { height: 120, entryGap: 16 },
      { height: 0, entryGap: 0 },
      { height: 90, entryGap: 16 },
      { height: 0, entryGap: 0 },
    ]);
  });

  it('uses the tallest item of a row as the row height', () => {
    expect(rowPackedEntryMetrics([100, 140], 2, 16)).toEqual([
      { height: 140, entryGap: 16 },
      { height: 0, entryGap: 0 },
    ]);
  });

  it('charges a lone trailing entry the full row height', () => {
    expect(rowPackedEntryMetrics([100, 100, 60], 2, 16)).toEqual([
      { height: 100, entryGap: 16 },
      { height: 0, entryGap: 0 },
      { height: 60, entryGap: 16 },
    ]);
  });

  it('keeps row pairs atomic so a page never splits a row', () => {
    const metrics = rowPackedEntryMetrics([100, 100, 100, 100], 2, 16);
    const units: PageUnit[] = [
      { kind: 'head', height: 40, section: 0 },
      ...metrics.map((metric, entryIndex) => ({
        kind: 'entry' as const,
        height: metric.height,
        section: 0,
        entry: entryIndex,
        entryGap: metric.entryGap,
      })),
    ];
    // Row height 100 + head 40 fits a 300px page; a per-entry measure
    // (100 each + gaps) would spill the second row onto page 2.
    expect(packPageUnits(units, 300)).toEqual([[0, 1, 2, 3, 4]]);
  });
});
