/**
 * Pure pagination math for `PagedResume`. Heights arrive in px from DOM
 * measurement; gaps are analytic because they come from MUI `Stack spacing`
 * on a fixed 8px rhythm (spacing={3} -> 24px between top-level blocks,
 * spacing={2}/`{1}` -> 16px/8px between entries).
 */

/** @internal Gap between top-level blocks on the same page (Stack spacing={3}); specs assert pagination math through it. */
export const PAGE_BLOCK_GAP_PX = 24;

export interface PageUnit {
  kind: 'block' | 'head' | 'entry';
  /** Content height in px, margins excluded. */
  height: number;
  /** Section index for 'head'/'entry' units. */
  section?: number | undefined;
  /** Entry index within the section for 'entry' units. */
  entry?: number | undefined;
  /** Gap between consecutive entries of this section (Stack spacing). */
  entryGap?: number | undefined;
}

function previousUnit(units: PageUnit[], page: number[]): PageUnit | undefined {
  return units[page[page.length - 1] ?? -1];
}

/** Gap charged to an 'entry' unit: the section's entry gap only when the
 * previous unit on the page is an entry of the same section. */
function entryGap(units: PageUnit[], unit: PageUnit, page: number[]): number {
  const previous = previousUnit(units, page);
  if (previous?.kind === 'entry' && previous.section === unit.section) {
    return unit.entryGap ?? 0;
  }
  // First entry after its own section head: the head height already
  // includes the margin above the entries stack.
  return 0;
}

function unitGap(units: PageUnit[], index: number, page: number[]): number {
  if (page.length === 0) return 0;
  const unit = units[index];
  if (unit?.kind !== 'entry') return PAGE_BLOCK_GAP_PX;
  return entryGap(units, unit, page);
}

/** An entry directly after its own section head on the same page. */
function isBondedEntry(units: PageUnit[], index: number, page: number[]) {
  const unit = units[index];
  const last = units[page[page.length - 1] ?? -1];
  return (
    unit?.kind === 'entry' &&
    last?.kind === 'head' &&
    last.section === unit.section
  );
}

function bondedFirstEntryHeight(
  units: PageUnit[],
  index: number,
  unit: PageUnit,
): number {
  const firstEntry = units[index + 1];
  if (firstEntry?.kind === 'entry' && firstEntry.section === unit.section) {
    return firstEntry.height;
  }
  return 0;
}

/** Extra height a section head carries: its bonded first entry, when the
 * entry directly follows the head on the same page. */
function bondedEntryHeight(
  units: PageUnit[],
  index: number,
  unit: PageUnit | undefined,
  page: number[],
): number {
  if (unit?.kind !== 'head' || page.length === 0) return 0;
  return bondedFirstEntryHeight(units, index, unit);
}

/** Height + preceding gap, plus the first entry when the head is bonded. */
function unitFit(
  units: PageUnit[],
  index: number,
  page: number[],
  gap: number,
): number {
  const unit = units[index];
  return (
    (unit?.height ?? 0) + gap + bondedEntryHeight(units, index, unit, page)
  );
}

/**
 * Greedy first-fit packing of measured units into fixed-capacity pages.
 * A section 'head' is bonded to its first entry - they always land on the
 * same page, even when the pair overflows a page. Returns pages as lists
 * of unit indices.
 */
interface PackState {
  pages: number[][];
  page: number[];
  used: number;
}

function flushPage(state: PackState): void {
  if (state.page.length > 0) state.pages.push(state.page);
  state.page = [];
  state.used = 0;
}

/** Places one unit on the current page, or wraps to a fresh page first.
 * A bonded entry never triggers the wrap - head and first entry stay
 * together even when the pair overflows. */
function placeUnit(
  state: PackState,
  units: PageUnit[],
  index: number,
  capacityPx: number,
): void {
  const unit = units[index];
  if (!unit) return;

  const gap = unitGap(units, index, state.page);
  const fit = unitFit(units, index, state.page, gap);
  const overflows = state.used + fit > capacityPx;
  const canWrap =
    state.page.length > 0 && !isBondedEntry(units, index, state.page);

  if (overflows && canWrap) {
    flushPage(state);
    state.page.push(index);
    state.used = unit.height;
    return;
  }

  state.page.push(index);
  state.used += unit.height + gap;
}

export interface EntryRowMetric {
  height: number;
  entryGap: number;
}

/**
 * Converts per-entry measured heights into the heights pagination should
 * charge. Entries laid out in `columns` share a row whose height is the
 * tallest item; charging each entry the full row height would double-count
 * and break pages early. The row's height and gap are charged once, on the
 * row's first entry - followers cost 0, which also keeps a row atomic: a
 * follower can never trigger the wrap that would split the row.
 */
export function rowPackedEntryMetrics(
  itemHeights: number[],
  columns: number,
  gap: number,
): EntryRowMetric[] {
  const cols = Math.max(1, Math.floor(columns));
  const metrics: EntryRowMetric[] = [];
  for (let rowStart = 0; rowStart < itemHeights.length; rowStart += cols) {
    const row = itemHeights.slice(rowStart, rowStart + cols);
    const rowHeight = Math.max(0, ...row);
    row.forEach((_, offset) => {
      metrics.push({
        height: offset === 0 ? rowHeight : 0,
        entryGap: offset === 0 ? gap : 0,
      });
    });
  }
  return metrics;
}

export function packPageUnits(
  units: PageUnit[],
  capacityPx: number,
): number[][] {
  if (capacityPx <= 0) {
    return units.length ? [units.map((_, i) => i)] : [];
  }

  const state: PackState = { pages: [], page: [], used: 0 };
  for (let i = 0; i < units.length; i += 1) {
    placeUnit(state, units, i, capacityPx);
  }
  flushPage(state);
  return state.pages;
}
