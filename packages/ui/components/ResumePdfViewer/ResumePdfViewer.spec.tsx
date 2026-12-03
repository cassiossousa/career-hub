import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { resumePdfDocumentSchema } from '../../pdf/schema';
import { PagedResumePdfViewer } from './PagedResumePdfViewer';
import { ResumePdfViewer } from './ResumePdfViewer';
import { RESUME_PDF_SPEC_LABELS } from './specFixtures';
import type { ResumePdfDocument } from './types';

const SAMPLE_NAME = 'Ada Lovelace';

const FULL_DOCUMENT: ResumePdfDocument = {
  schemaVersion: 1,
  basics: {
    fullName: SAMPLE_NAME,
    headline: 'Engineer',
    subtitle: 'Polymath',
    location: 'London',
    links: [{ label: 'Site', url: 'https://example.com' }],
  },
  summary: 'First programmer.',
  experience: [
    {
      company: 'Analytical Engines',
      role: 'Chief Mathematician',
      location: 'London',
      period: '1843-1852',
      bullets: ['Wrote the first algorithm', 'Coined the term'],
    },
  ],
  projects: [
    {
      title: 'Notes on the Engine',
      technologies: ['Notes G', 'Punch cards'],
      repoUrl: 'https://example.com/repo',
      demoUrl: 'https://example.com/demo',
      highlights: ['Translated Menabrea'],
    },
    {
      title: 'Private project',
      highlights: ['No links'],
    },
  ],
  skillGroups: [{ category: 'Languages', items: ['English', 'French'] }],
  education: [
    {
      institution: 'Self-taught',
      degree: 'Mathematics',
      fieldOfStudy: 'Computing',
      period: '1830s',
      details: 'Correspondence course',
    },
  ],
  certifications: [{ name: 'Fellow', issuer: 'Royal Society', year: '1835' }],
  languages: [{ name: 'English', proficiency: 'Native' }, { name: 'French' }],
};

function renderDocumentTwice(options: {
  printLabel?: string;
  paged?: boolean;
}) {
  const { printLabel, paged } = options;
  const Viewer = paged ? PagedResumePdfViewer : ResumePdfViewer;
  const first = render(
    <Viewer
      document={FULL_DOCUMENT}
      labels={RESUME_PDF_SPEC_LABELS}
      printLabel={printLabel}
    />,
  );
  const firstHtml = first.container.innerHTML;
  first.unmount();

  const second = render(
    <Viewer
      document={FULL_DOCUMENT}
      labels={{ ...RESUME_PDF_SPEC_LABELS }}
      printLabel={printLabel}
    />,
  );

  return { firstHtml, secondHtml: second.container.innerHTML };
}

describe('ResumePdfViewer', () => {
  it('renders the header with name, title line, location and links', () => {
    render(
      <ResumePdfViewer
        document={FULL_DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
      />,
    );

    expect(
      screen.getByRole('heading', { name: SAMPLE_NAME }),
    ).toBeInTheDocument();
    expect(screen.getByText('Engineer - Polymath')).toBeInTheDocument();
    expect(screen.getByText('London')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Site' })).toHaveAttribute(
      'href',
      'https://example.com',
    );
  });

  it('separates multiple header links with a bullet', () => {
    render(
      <ResumePdfViewer
        document={{
          ...FULL_DOCUMENT,
          basics: {
            ...FULL_DOCUMENT.basics,
            links: [
              { label: 'Site', url: 'https://example.com' },
              { label: 'GitHub', url: 'https://github.com/example' },
            ],
          },
        }}
        labels={RESUME_PDF_SPEC_LABELS}
      />,
    );

    const header = screen
      .getByRole('heading', { name: SAMPLE_NAME })
      .closest('header');
    expect(header).not.toBeNull();
    expect(header).toHaveTextContent('-');
    expect(screen.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
      'href',
      'https://github.com/example',
    );
  });

  it('renders every populated section with its entries', () => {
    render(
      <ResumePdfViewer
        document={FULL_DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
      />,
    );

    expect(screen.getByText('First programmer.')).toBeInTheDocument();
    expect(screen.getByText('Chief Mathematician')).toBeInTheDocument();
    expect(screen.getByText('Analytical Engines')).toBeInTheDocument();
    expect(screen.getByText('London | 1843-1852')).toBeInTheDocument();
    expect(screen.getByText('Wrote the first algorithm')).toBeInTheDocument();

    expect(screen.getByText('Notes on the Engine')).toBeInTheDocument();
    expect(screen.getByText('Notes G, Punch cards')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Repository' })).toHaveAttribute(
      'href',
      'https://example.com/repo',
    );
    expect(screen.getByRole('link', { name: 'Demo' })).toHaveAttribute(
      'href',
      'https://example.com/demo',
    );
    expect(screen.getByText('Translated Menabrea')).toBeInTheDocument();

    expect(screen.getByText('Languages: English, French')).toBeInTheDocument();
    expect(screen.getByText('Mathematics - Computing')).toBeInTheDocument();
    expect(screen.getByText('Correspondence course')).toBeInTheDocument();
    expect(screen.getByText('Fellow')).toBeInTheDocument();
    expect(screen.getByText('Royal Society')).toBeInTheDocument();
    expect(screen.getByText('1835')).toBeInTheDocument();
    expect(screen.getByText('English - Native')).toBeInTheDocument();
    expect(screen.getByText('French')).toBeInTheDocument();
  });

  it('omits sections whose data is missing or empty', () => {
    render(
      <ResumePdfViewer
        document={{
          schemaVersion: 1,
          basics: { fullName: 'Bare Bones', links: [] },
          experience: [],
          languages: [{ name: 'English' }],
        }}
        labels={RESUME_PDF_SPEC_LABELS}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Bare Bones' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Summary')).not.toBeInTheDocument();
    expect(screen.queryByText('Experience')).not.toBeInTheDocument();
    expect(screen.queryByText('Projects')).not.toBeInTheDocument();
    expect(screen.queryByText('Education')).not.toBeInTheDocument();
    expect(screen.queryByText('Certifications')).not.toBeInTheDocument();
    expect(screen.getByText('Languages')).toBeInTheDocument();
    expect(screen.getByText('English')).toBeInTheDocument();
  });
});

describe('ResumePdfViewer - print and rendering', () => {
  it('renders no print button without a printLabel', () => {
    render(
      <ResumePdfViewer
        document={FULL_DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
      />,
    );
    expect(
      screen.queryByRole('button', { name: /pdf/i }),
    ).not.toBeInTheDocument();
  });

  it('renders one continuous page', () => {
    render(
      <ResumePdfViewer
        document={FULL_DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
      />,
    );

    expect(document.querySelectorAll('.resume-print-page')).toHaveLength(1);
    expect(document.querySelector('[data-pdf-probe]')).not.toBeInTheDocument();
  });

  it('renders fixed A4 pages with PagedResumePdfViewer', () => {
    render(
      <PagedResumePdfViewer
        document={FULL_DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
        printLabel="Download PDF"
      />,
    );

    const pages = document.querySelectorAll('.resume-print-page');
    expect(pages.length).toBeGreaterThanOrEqual(1);
    expect(pages[0]?.textContent).toContain(SAMPLE_NAME);
    expect(pages[0]?.textContent).toContain('Analytical Engines');
  });

  it('invokes the browser print dialog when the print label is clicked', async () => {
    const print = jest.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    render(
      <ResumePdfViewer
        document={FULL_DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
        printLabel="Download PDF"
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Download PDF' }));

    expect(print).toHaveBeenCalledTimes(1);
  });

  it('renders only the schema-declared fields of the document it receives', () => {
    // The viewer contract is `z.infer<resumePdfDocumentSchema>`: anything
    // outside the schema is stripped at parse time and can never render.
    const document = resumePdfDocumentSchema.parse({
      ...FULL_DOCUMENT,
      injectedField: 'INJECTED-CONTENT',
      basics: { ...FULL_DOCUMENT.basics, injectedField: 'INJECTED-BASICS' },
    });

    render(
      <ResumePdfViewer document={document} labels={RESUME_PDF_SPEC_LABELS} />,
    );

    expect(screen.queryByText(/INJECTED/)).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: SAMPLE_NAME }),
    ).toBeInTheDocument();
  });
});

describe('ResumePdfViewer - print CSS', () => {
  it('keeps the print chrome resets when pageSx adds its own print overrides', () => {
    // Regression: spreading `pageSx` after `resumePrintPageSx` used to
    // replace the whole '@media print' block, so border/box-shadow/
    // box-decoration-break resets were lost and the paper border printed
    // as a bar at the top of page 1 and again at the end of the last page.
    render(
      <ResumePdfViewer
        document={FULL_DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
        pageSx={{
          maxWidth: 768,
          p: 4,
          '@media print': { p: '14mm', maxWidth: 'none', m: 0 },
        }}
      />,
    );

    const paper = document.querySelector('.resume-print-page');
    expect(paper).not.toBeNull();
    const generatedClass = [...(paper?.classList ?? [])].find((name) =>
      name.startsWith('css-'),
    );
    expect(generatedClass).toBeDefined();

    // Emotion inserts rules via CSSOM, so `textContent` stays empty -
    // read the rules back through `sheet.cssRules` instead.
    const cssText = [...document.querySelectorAll('style')]
      .map((style) => {
        if (!style.sheet) return '';
        try {
          return [...style.sheet.cssRules]
            .map((rule) => rule.cssText)
            .join('\n');
        } catch {
          return '';
        }
      })
      .join('\n');
    const printBlocks = cssText
      .split('@media print')
      .slice(1)
      .map((block) => block.split('@media')[0] ?? '');
    // MUI may emit the base resets and the consumer overrides as separate
    // `@media print` rules for the same class - the cascade merges them,
    // so assert on the union of every print block targeting the paper.
    const paperPrintCss = printBlocks
      .filter((block) => block.includes(`.${generatedClass}`))
      .join('\n');

    expect(paperPrintCss).not.toBe('');
    expect(paperPrintCss).toMatch(/border:\s*0/);
    expect(paperPrintCss).toMatch(/box-shadow:\s*none/);
    expect(paperPrintCss).toMatch(/box-decoration-break:\s*clone/);
    // The consumer's own print overrides must survive the merge.
    expect(paperPrintCss).toMatch(/padding:\s*14mm/);
    expect(paperPrintCss).toMatch(/max-width:\s*none/);
  });

  it('renders byte-identical markup every time for the same document', () => {
    const { firstHtml, secondHtml } = renderDocumentTwice({
      printLabel: 'Download PDF',
    });

    expect(secondHtml).toBe(firstHtml);
  });

  it('renders byte-identical multi-page markup every time for the same document', () => {
    const { firstHtml, secondHtml } = renderDocumentTwice({ paged: true });

    expect(secondHtml).toBe(firstHtml);
  });
});
