import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { Fragment } from 'react';
import { RESUME_PDF_SPEC_LABELS } from '../../testkit/ResumePdfViewerFixture';
import { buildResumePdfBlocks } from './ResumePdfBlocks';
import type { ResumePdfDocument } from './types';

const LABELS = RESUME_PDF_SPEC_LABELS;

function minimalDocument(): ResumePdfDocument {
  return {
    schemaVersion: 1,
    basics: { fullName: 'Bare Bones', links: [] },
  };
}

function blockKeys(document: ResumePdfDocument) {
  return buildResumePdfBlocks(document, LABELS).blocks.map((b) => b.key);
}

describe('buildResumePdfBlocks', () => {
  it('builds only the header block and no sections for a bare document', () => {
    const { blocks, sections } = buildResumePdfBlocks(
      minimalDocument(),
      LABELS,
    );

    expect(blocks.map((b) => b.key)).toEqual(['header']);
    expect(blocks[0]?.kind).toBe('block');
    expect(sections).toHaveLength(0);
  });

  it('orders blocks as header, summary, sections, skills, education, languages', () => {
    const document: ResumePdfDocument = {
      ...minimalDocument(),
      summary: 'Summary text.',
      experience: [
        {
          company: 'Analytical Engines',
          role: 'Chief Mathematician',
          period: '1843-1852',
          bullets: ['Wrote the first algorithm'],
        },
      ],
      projects: [{ title: 'Notes on the Engine', highlights: ['Translated'] }],
      skillGroups: [{ category: 'Languages', items: ['English'] }],
      education: [{ institution: 'Self-taught', degree: 'Mathematics' }],
      languages: [{ name: 'English' }],
    };

    expect(blockKeys(document)).toEqual([
      'header',
      'summary',
      'section-0',
      'section-1',
      'skillGroups',
      'section-2',
      'languages',
    ]);
  });

  it('skips entry sections whose entries are missing or empty', () => {
    const document: ResumePdfDocument = {
      ...minimalDocument(),
      experience: [],
      projects: [],
      education: [],
      certifications: [],
    };

    const { blocks, sections } = buildResumePdfBlocks(document, LABELS);

    expect(blocks.map((b) => b.key)).toEqual(['header']);
    expect(sections).toHaveLength(0);
  });

  it('renders section slices containing only the requested entries', () => {
    const document: ResumePdfDocument = {
      ...minimalDocument(),
      experience: [
        {
          company: 'Alpha',
          role: 'Engineer',
          period: '2020',
          bullets: [],
        },
        {
          company: 'Beta',
          role: 'Engineer',
          period: '2021',
          bullets: [],
        },
      ],
    };

    const { sections } = buildResumePdfBlocks(document, LABELS);
    expect(sections).toHaveLength(1);

    const slice = sections[0]?.renderSlice(0, 1, true);
    const { container } = render(slice);

    expect(container.textContent).toContain('Alpha');
    expect(container.textContent).not.toContain('Beta');
  });

  it('omits the skillGroups block when no group has items', () => {
    const document: ResumePdfDocument = {
      ...minimalDocument(),
      skillGroups: [{ category: 'Tools', items: [] }],
    };

    expect(blockKeys(document)).toEqual(['header']);
  });

  it('keeps the skillGroups block when at least one group has items', () => {
    const document: ResumePdfDocument = {
      ...minimalDocument(),
      skillGroups: [
        { category: 'Tools', items: [] },
        { category: 'Languages', items: ['English'] },
      ],
    };

    expect(blockKeys(document)).toEqual(['header', 'skillGroups']);
  });

  it('omits the languages block when the list is empty or missing', () => {
    expect(blockKeys({ ...minimalDocument(), languages: [] })).toEqual([
      'header',
    ]);
    expect(blockKeys(minimalDocument())).toEqual(['header']);
  });
});

function renderHeader(document: ResumePdfDocument) {
  const { blocks } = buildResumePdfBlocks(document, LABELS);
  const header = blocks.find((b) => b.key === 'header');
  return render(header?.node);
}

describe('buildResumePdfBlocks - header', () => {
  it('joins headline and subtitle with a dash, skipping missing parts', () => {
    const document: ResumePdfDocument = {
      ...minimalDocument(),
      basics: { fullName: 'Bare Bones', headline: 'Engineer', links: [] },
    };

    renderHeader(document);

    expect(screen.getByText('Engineer')).toBeInTheDocument();
    expect(screen.queryByText(/Engineer -/)).not.toBeInTheDocument();
  });

  it('omits the title line when headline and subtitle are missing', () => {
    const { container } = renderHeader(minimalDocument());

    expect(container.querySelector('p')).not.toBeInTheDocument();
    expect(container).toHaveTextContent('Bare Bones');
  });

  it('centers the header content', () => {
    const { container } = renderHeader(minimalDocument());

    const headerEl = container.querySelector('header') as HTMLElement;
    const style = getComputedStyle(headerEl);
    expect(style.alignItems).toBe('center');
    expect(style.textAlign).toBe('center');
  });
});

const LINKED_DOCUMENT: ResumePdfDocument = {
  schemaVersion: 1,
  basics: {
    fullName: 'Linked Person',
    links: [{ label: 'Site', url: 'https://example.com' }],
  },
  projects: [
    {
      title: 'Demo project',
      repoUrl: 'https://example.com/repo',
      demoUrl: 'https://example.com/demo',
      highlights: ['Shipped it'],
    },
  ],
};

function renderAllBlocks(
  document: ResumePdfDocument,
  options?: Parameters<typeof buildResumePdfBlocks>[2],
) {
  const { blocks } = buildResumePdfBlocks(document, LABELS, options);
  return render(
    blocks.map((block) => <Fragment key={block.key}>{block.node}</Fragment>),
  );
}

describe('buildResumePdfBlocks - output modes', () => {
  it('keeps anchored header and project links by default', () => {
    renderAllBlocks(LINKED_DOCUMENT);

    expect(screen.getByRole('link', { name: 'Site' })).toHaveAttribute(
      'href',
      'https://example.com',
    );
    expect(
      screen.getByRole('link', { name: 'Repository' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Demo' })).toBeInTheDocument();
  });

  it('renders header links as plain URLs and hides project links in print mode', () => {
    renderAllBlocks(LINKED_DOCUMENT, { outputMode: 'print' });

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('https://example.com')).toBeInTheDocument();
    expect(screen.queryByText('Repository')).not.toBeInTheDocument();
    expect(screen.queryByText('Demo')).not.toBeInTheDocument();
    expect(screen.getByText('Demo project')).toBeInTheDocument();
  });
});
