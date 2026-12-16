import type { ReactNode } from 'react';
import { type PageUnit, rowPackedEntryMetrics } from './pagination';
import type { ResumePdfDocumentBlock } from './ResumePdfBlocks';
import type { ResumePdfBlockKind } from './types';

export type ResumePageUnit = PageUnit & { node?: ReactNode | undefined };

export interface PagedLayout {
  pages: number[][];
  units: ResumePageUnit[];
}

export interface Chunk {
  key: string;
  type: ResumePdfBlockKind;
  node?: ReactNode | undefined;
  section?: number | undefined;
  start?: number | undefined;
  count?: number | undefined;
  titled?: boolean | undefined;
}

interface OpenSectionRun {
  key: string;
  section: number;
  start: number;
  count: number;
  titled: boolean;
}

interface ChunkBuild {
  chunks: Chunk[];
  open: OpenSectionRun | null;
}

function closeOpenRun(build: ChunkBuild): void {
  if (!build.open) return;
  build.chunks.push({
    key: build.open.key,
    type: 'section',
    section: build.open.section,
    start: build.open.start,
    count: build.open.count,
    titled: build.open.titled,
  });
  build.open = null;
}

function placeBlockUnit(
  build: ChunkBuild,
  index: number,
  unit: ResumePageUnit,
) {
  closeOpenRun(build);
  if (unit.node) {
    build.chunks.push({ key: `u${index}`, type: 'block', node: unit.node });
  }
}

function placeEntryUnit(
  build: ChunkBuild,
  index: number,
  unit: ResumePageUnit,
) {
  const open = build.open;
  if (open && open.section === unit.section) {
    open.count += 1;
    return;
  }
  closeOpenRun(build);
  build.open = {
    key: `u${index}`,
    section: unit.section ?? -1,
    start: unit.entry ?? 0,
    count: 1,
    titled: false,
  };
}

function placeHeadUnit(build: ChunkBuild, index: number, unit: ResumePageUnit) {
  closeOpenRun(build);
  build.open = {
    key: `u${index}`,
    section: unit.section ?? -1,
    start: 0,
    count: 0,
    titled: true,
  };
}

function placeUnit(build: ChunkBuild, index: number, unit: ResumePageUnit) {
  if (unit.kind === 'block') {
    placeBlockUnit(build, index, unit);
    return;
  }
  if (unit.kind === 'entry') {
    placeEntryUnit(build, index, unit);
    return;
  }
  placeHeadUnit(build, index, unit);
}

export function chunksForPage(
  indices: number[],
  units: ResumePageUnit[],
): Chunk[] {
  const build: ChunkBuild = { chunks: [], open: null };
  for (const index of indices) {
    const unit = units[index];
    if (unit) placeUnit(build, index, unit);
  }
  closeOpenRun(build);
  return build.chunks;
}

function sectionUnits(
  wrapper: HTMLElement,
  spec: ResumePdfDocumentBlock,
): ResumePageUnit[] {
  const sectionEl = wrapper.querySelector('section');
  const contentEl = sectionEl?.lastElementChild;
  if (
    !(sectionEl instanceof HTMLElement) ||
    !(contentEl instanceof HTMLElement)
  ) {
    return [];
  }
  const head: ResumePageUnit = {
    kind: 'head',
    height: sectionEl.offsetHeight - contentEl.offsetHeight,
    section: spec.sectionIndex,
  };
  const items = Array.from(contentEl.children).filter(
    (child): child is HTMLElement => child instanceof HTMLElement,
  );
  const metrics = rowPackedEntryMetrics(
    items.map((item) => item.offsetHeight),
    spec.columns ?? 1,
    spec.entryGap ?? 0,
  );
  const entries: ResumePageUnit[] = metrics.map((metric, entry) => ({
    kind: 'entry',
    height: metric.height,
    section: spec.sectionIndex,
    entry,
    entryGap: metric.entryGap,
  }));
  return [head, ...entries];
}

function unitsForWrapper(
  wrapper: HTMLElement,
  spec: ResumePdfDocumentBlock | undefined,
): ResumePageUnit[] {
  if (spec?.kind !== 'section') {
    return [{ kind: 'block', height: wrapper.offsetHeight, node: spec?.node }];
  }
  return sectionUnits(wrapper, spec);
}

export function measureUnits(
  container: HTMLElement,
  blocks: ResumePdfDocumentBlock[],
): ResumePageUnit[] {
  const units: ResumePageUnit[] = [];
  container
    .querySelectorAll<HTMLElement>('[data-pdf-block]')
    .forEach((wrapper, index) => {
      units.push(...unitsForWrapper(wrapper, blocks[index]));
    });
  return units;
}
