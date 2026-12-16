import type { ResumePageUnit } from './pagedLayout';
import { chunksForPage, measureUnits } from './pagedLayout';
import type { PageUnit } from './pagination';
import type { ResumePdfDocumentBlock } from './ResumePdfBlocks';

function unit(
  kind: PageUnit['kind'],
  overrides: Partial<ResumePageUnit> = {},
): ResumePageUnit {
  return { kind, height: 10, ...overrides };
}

function blockUnit(height = 10, node: ResumePageUnit['node'] = null) {
  return unit('block', { height, node });
}

function headUnit(section: number | undefined, height = 40) {
  return unit('head', { height, section });
}

function entryUnit(
  section: number | undefined,
  entry: number | undefined,
  height = 60,
) {
  return unit('entry', { height, section, entry, entryGap: 16 });
}

describe('chunksForPage', () => {
  it('emits a block chunk keyed by unit position', () => {
    const node = <div data-testid="node" />;
    expect(chunksForPage([0], [blockUnit(10, node)])).toEqual([
      { key: 'u0', type: 'block', node },
    ]);
  });

  it('skips block units that carry no node', () => {
    expect(chunksForPage([0], [blockUnit(10, null)])).toEqual([]);
    expect(chunksForPage([0], [unit('block', { height: 10 })])).toEqual([]);
  });

  it('merges consecutive entries of one section into a single run', () => {
    const chunks = chunksForPage(
      [0, 1, 2, 3, 4],
      [
        headUnit(0),
        entryUnit(0, 0),
        entryUnit(0, 1),
        headUnit(1),
        entryUnit(1, 0),
      ],
    );

    expect(chunks).toEqual([
      {
        key: 'u0',
        type: 'section',
        section: 0,
        start: 0,
        count: 2,
        titled: true,
      },
      {
        key: 'u3',
        type: 'section',
        section: 1,
        start: 0,
        count: 1,
        titled: true,
      },
    ]);
  });

  it('splits the run when the section changes without a new head', () => {
    const chunks = chunksForPage(
      [0, 1, 2],
      [headUnit(0), entryUnit(0, 0), entryUnit(1, 0)],
    );

    expect(chunks.map((chunk) => chunk.section)).toEqual([0, 1]);
    expect(chunks.map((chunk) => chunk.count)).toEqual([1, 1]);
  });

  it('keeps sectionless entries in separate runs', () => {
    const chunks = chunksForPage(
      [0, 1],
      [entryUnit(undefined, 0), entryUnit(undefined, 1)],
    );

    // section falls back to -1 while unit.section stays undefined, so the
    // second entry cannot join the first run.
    expect(chunks).toHaveLength(2);
    expect(chunks.every((chunk) => chunk.section === -1)).toBe(true);
  });

  it('keeps a sectionless head from bonding to a sectionless entry', () => {
    const chunks = chunksForPage(
      [0, 1],
      [headUnit(undefined), entryUnit(undefined, 0)],
    );

    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toMatchObject({ titled: true, count: 0 });
    expect(chunks[1]).toMatchObject({ titled: false, count: 1 });
  });

  it('ignores indices that have no measured unit', () => {
    const chunks = chunksForPage([0, 7], [blockUnit(10, <div />)]);

    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toMatchObject({ key: 'u0', type: 'block' });
  });
});

function mountWrapper(inner: string, height = 100): HTMLElement {
  const container = document.createElement('div');
  container.innerHTML = `<div data-pdf-block data-h="${height}">${inner}</div>`;
  return container;
}

function sectionSpec(
  overrides: Partial<ResumePdfDocumentBlock> = {},
): ResumePdfDocumentBlock {
  return {
    key: 'projects',
    kind: 'section',
    node: null,
    sectionIndex: 3,
    entryGap: 16,
    columns: 2,
    ...overrides,
  };
}

describe('measureUnits', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    jest
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockImplementation(function (this: HTMLElement) {
        const height = this.getAttribute('data-h');
        return height === null ? 0 : Number(height);
      });
  });

  it('returns no units for a section wrapper without a section element', () => {
    const container = mountWrapper('<div data-h="50">plain</div>');

    expect(measureUnits(container, [sectionSpec()])).toEqual([]);
  });

  it('returns no units when the section content is not an HTMLElement', () => {
    const container = mountWrapper(
      '<section data-h="200"><svg data-h="160"></svg></section>',
    );

    expect(measureUnits(container, [sectionSpec()])).toEqual([]);
  });

  it('measures head and row-packed entries, skipping non-HTML children', () => {
    const container = mountWrapper(`
      <section data-h="200">
        <header data-h="40"></header>
        <div class="content" data-h="160">
          <article class="item" data-h="60"></article>
          <article class="item" data-h="80"></article>
          <svg data-h="999"></svg>
        </div>
      </section>
    `);

    const units = measureUnits(container, [sectionSpec()]);

    expect(units).toEqual([
      { kind: 'head', height: 40, section: 3 },
      { kind: 'entry', height: 80, section: 3, entry: 0, entryGap: 16 },
      { kind: 'entry', height: 0, section: 3, entry: 1, entryGap: 0 },
    ]);
  });

  it('falls back to a block unit when the spec is missing or not a section', () => {
    const container = mountWrapper('<div data-h="77">content</div>');

    expect(measureUnits(container, [])).toEqual([
      { kind: 'block', height: 100, node: undefined },
    ]);
    expect(
      measureUnits(container, [{ key: 'k', kind: 'block', node: 'NODE' }]),
    ).toEqual([{ kind: 'block', height: 100, node: 'NODE' }]);
  });
});
