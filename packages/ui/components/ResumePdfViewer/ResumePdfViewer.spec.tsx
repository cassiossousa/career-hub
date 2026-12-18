import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { resumePdfDocumentSchema } from '../../pdf/schema';
import { cssRulesFor } from '../../testkit/emotionCss';
import {
  expectNoMarginControls,
  FULL_DOCUMENT,
  marginSlider,
  nudgeLeftMargin,
  RESUME_MARGIN_SPEC_LABELS,
  RESUME_OUTPUT_MODE_SPEC_LABELS,
  RESUME_PDF_SPEC_LABELS,
  RESUME_PROJECT_LAYOUT_SPEC_LABELS,
  SAMPLE_NAME,
} from '../../testkit/ResumePdfViewerFixture';
import { ResumePdfViewer } from './ResumePdfViewer';
import type { ResumeOutputMode, ResumePdfViewerMode } from './types';

const SITE_URL = 'https://example.com';
const ARIA_PRESSED = 'aria-pressed';

function renderLayoutViewer() {
  render(
    <ResumePdfViewer
      document={FULL_DOCUMENT}
      labels={RESUME_PDF_SPEC_LABELS}
      projectLayoutLabels={RESUME_PROJECT_LAYOUT_SPEC_LABELS}
    />,
  );
}

function renderColumnsLayout(mode: ResumePdfViewerMode = 'one-page') {
  render(
    <ResumePdfViewer
      document={FULL_DOCUMENT}
      labels={RESUME_PDF_SPEC_LABELS}
      projectLayoutLabels={RESUME_PROJECT_LAYOUT_SPEC_LABELS}
      defaultProjectLayout="columns"
      mode={mode}
    />,
  );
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
      SITE_URL,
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
              { label: 'Site', url: SITE_URL },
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

    expect(screen.getByText('Languages:').closest('li')).toHaveTextContent(
      'Languages: English, French',
    );
    expect(screen.getByText('Mathematics - Computing')).toBeInTheDocument();
    expect(screen.getByText('Correspondence course')).toBeInTheDocument();
    expect(screen.getByText('Fellow')).toBeInTheDocument();
    expect(screen.getByText('Royal Society')).toBeInTheDocument();
    expect(screen.getByText('1835')).toBeInTheDocument();
    expect(screen.getByText('English').closest('li')).toHaveTextContent(
      'English - Native',
    );
    expect(screen.getByText('French').closest('li')).toHaveTextContent(
      'French',
    );
  });

  it('omits sections whose data is missing or empty', () => {
    const { container } = render(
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

    expect(screen.getByRole('heading', { name: 'Bare Bones' })).toBeVisible();
    expect(screen.queryByText('Summary')).not.toBeInTheDocument();
    expect(screen.queryByText('Experience')).not.toBeInTheDocument();
    expect(screen.queryByText('Projects')).not.toBeInTheDocument();
    expect(screen.queryByText('Education')).not.toBeInTheDocument();
    expect(screen.queryByText('Certifications')).not.toBeInTheDocument();
    expect(container).toHaveTextContent('Languages');
    expect(container).toHaveTextContent('English');
  });
});

describe('ResumePdfViewer - print and rendering', () => {
  it('renders no print button without a printLabel', () => {
    const { container } = render(
      <ResumePdfViewer
        document={FULL_DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
      />,
    );
    expect(screen.getByRole('heading', { name: SAMPLE_NAME })).toBeVisible();
    expect(container.querySelectorAll('button')).toHaveLength(0);
  });

  it('renders one continuous page', () => {
    render(
      <ResumePdfViewer
        document={FULL_DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
        mode="one-page"
      />,
    );

    expect(document.querySelectorAll('.resume-print-page')).toHaveLength(1);
    expect(document.querySelector('[data-pdf-probe]')).not.toBeInTheDocument();
  });

  it('renders fixed A4 pages in multi-page mode', () => {
    render(
      <ResumePdfViewer
        document={FULL_DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
        printLabel="Download PDF"
        mode="multi-page"
      />,
    );

    const pages = document.querySelectorAll('.resume-print-page');
    expect(pages.length).toBeGreaterThanOrEqual(1);
    expect(pages[0]?.textContent).toContain(SAMPLE_NAME);
    expect(pages[0]?.textContent).toContain('Analytical Engines');
  });
});

describe('ResumePdfViewer - project layout toggle', () => {
  it('renders no layout toggle without projectLayoutLabels', () => {
    render(
      <ResumePdfViewer
        document={FULL_DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
      />,
    );

    expect(
      screen.queryByRole('group', {
        name: RESUME_PROJECT_LAYOUT_SPEC_LABELS.group,
      }),
    ).not.toBeInTheDocument();
  });

  it('switches projects to a two-column grid when the columns option is picked', async () => {
    const user = userEvent.setup();
    renderLayoutViewer();

    expect(document.querySelector('.MuiGrid-container')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Two columns' }));

    expect(document.querySelector('.MuiGrid-container')).not.toBeNull();
  });

  it('marks the active layout option and exposes stable agent ids', async () => {
    const user = userEvent.setup();
    renderLayoutViewer();

    const group = screen.getByRole('group', {
      name: RESUME_PROJECT_LAYOUT_SPEC_LABELS.group,
    });
    expect(group).toHaveAttribute('data-agent-id', 'project-layout-controls');
    expect(getComputedStyle(group).alignItems).toBe('center');

    const single = screen.getByRole('button', { name: 'Single column' });
    const columns = screen.getByRole('button', { name: 'Two columns' });
    expect(single).toHaveAttribute('data-agent-id', 'project-layout-single');
    expect(columns).toHaveAttribute('data-agent-id', 'project-layout-columns');
    expect(single).toHaveAttribute(ARIA_PRESSED, 'true');
    expect(single).toHaveClass('Mui-selected');
    expect(columns).toHaveAttribute(ARIA_PRESSED, 'false');
    expect(columns).not.toHaveClass('Mui-selected');

    await user.click(columns);

    expect(single).toHaveAttribute(ARIA_PRESSED, 'false');
    expect(single).not.toHaveClass('Mui-selected');
    expect(columns).toHaveAttribute(ARIA_PRESSED, 'true');
    expect(columns).toHaveClass('Mui-selected');
  });

  it('honors defaultProjectLayout on first render', () => {
    renderColumnsLayout();

    expect(document.querySelector('.MuiGrid-container')).not.toBeNull();
  });

  it('labels the layout controls as applying to the projects section only', () => {
    renderLayoutViewer();

    const group = screen.getByRole('group', {
      name: RESUME_PROJECT_LAYOUT_SPEC_LABELS.group,
    });
    // The caption makes clear the toggle affects only the Projects
    // section, not the whole document.
    expect(group).toHaveTextContent(RESUME_PROJECT_LAYOUT_SPEC_LABELS.group);
  });

  it('renders the print button and layout controls inside the toolbar', () => {
    render(
      <ResumePdfViewer
        document={FULL_DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
        projectLayoutLabels={RESUME_PROJECT_LAYOUT_SPEC_LABELS}
        printLabel="Download PDF"
      />,
    );

    const toolbar = document.querySelector(
      '[data-agent-id="viewer-toolbar"]',
    ) as HTMLElement;
    expect(toolbar).not.toBeNull();
    expect(
      toolbar.contains(screen.getByRole('button', { name: 'Download PDF' })),
    ).toBe(true);
    expect(
      toolbar.contains(
        screen.getByRole('group', {
          name: RESUME_PROJECT_LAYOUT_SPEC_LABELS.group,
        }),
      ),
    ).toBe(true);

    // page -> zoom surface -> scroll box; the toolbar precedes the
    // scroll box.
    const scrollBox =
      document.querySelector('.resume-print-page')?.parentElement
        ?.parentElement;
    expect(scrollBox?.previousElementSibling).toBe(toolbar);
  });

  it('applies the columns layout in multi-page mode', () => {
    renderColumnsLayout('multi-page');

    expect(document.querySelector('.MuiGrid-container')).not.toBeNull();
  });
});

describe('ResumePdfViewer - print and document contract', () => {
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

    const { container } = render(
      <ResumePdfViewer document={document} labels={RESUME_PDF_SPEC_LABELS} />,
    );

    expect(screen.queryByText(/INJECTED/)).not.toBeInTheDocument();
    expect(container).toHaveTextContent(SAMPLE_NAME);
    expect(container).not.toHaveTextContent('INJECTED');
  });
});

function renderMarginedViewer(mode: ResumePdfViewerMode = 'multi-page') {
  return render(
    <ResumePdfViewer
      document={FULL_DOCUMENT}
      labels={RESUME_PDF_SPEC_LABELS}
      mode={mode}
      marginLabels={RESUME_MARGIN_SPEC_LABELS}
    />,
  );
}

describe('ResumePdfViewer - page margins', () => {
  it('renders the margin ruler in multi-page mode and adjusts page padding live', () => {
    renderMarginedViewer();

    const ruler = screen.getByRole('group', { name: 'Page margins' });
    expect(ruler).toBeInTheDocument();

    const pageSelector = '.resume-print-page';
    expect(
      getComputedStyle(document.querySelector(pageSelector) as HTMLElement)
        .paddingLeft,
    ).toBe('14mm');

    const left = nudgeLeftMargin();

    expect(left).toHaveAttribute('aria-valuenow', '15');
    expect(
      getComputedStyle(document.querySelector(pageSelector) as HTMLElement)
        .paddingLeft,
    ).toBe('15mm');
  });

  it('restores the default margins via the toolbar reset', () => {
    renderMarginedViewer();

    const left = marginSlider('Left margin');
    fireEvent.keyDown(left, { key: 'ArrowRight', shiftKey: true });
    expect(left).toHaveAttribute('aria-valuenow', '24');

    fireEvent.click(screen.getByRole('button', { name: 'More options' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Reset margins' }));

    expect(left).toHaveAttribute('aria-valuenow', '14');
  });

  it('does not render margin controls without margin labels', () => {
    render(
      <ResumePdfViewer
        document={FULL_DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
        mode="multi-page"
      />,
    );

    expectNoMarginControls();
  });
});

function renderOutputViewer(options?: {
  mode?: ResumePdfViewerMode;
  defaultOutputMode?: ResumeOutputMode;
}) {
  return render(
    <ResumePdfViewer
      document={FULL_DOCUMENT}
      labels={RESUME_PDF_SPEC_LABELS}
      outputModeLabels={RESUME_OUTPUT_MODE_SPEC_LABELS}
      mode={options?.mode}
      defaultOutputMode={options?.defaultOutputMode}
    />,
  );
}

function headerElement() {
  return screen
    .getByRole('heading', { name: SAMPLE_NAME })
    .closest('header') as HTMLElement;
}

describe('ResumePdfViewer - output modes', () => {
  it('renders no output toggle without outputModeLabels', () => {
    render(
      <ResumePdfViewer
        document={FULL_DOCUMENT}
        labels={RESUME_PDF_SPEC_LABELS}
      />,
    );

    expect(
      screen.queryByRole('group', {
        name: RESUME_OUTPUT_MODE_SPEC_LABELS.group,
      }),
    ).not.toBeInTheDocument();
  });

  it('defaults to PDF mode with anchored header and project links', () => {
    renderOutputViewer();

    expect(screen.getByRole('link', { name: 'Site' })).toHaveAttribute(
      'href',
      SITE_URL,
    );
    expect(
      screen.getByRole('link', { name: 'Repository' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Demo' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'PDF' })).toHaveAttribute(
      ARIA_PRESSED,
      'true',
    );
    expect(screen.getByRole('button', { name: 'Print' })).toHaveAttribute(
      ARIA_PRESSED,
      'false',
    );
  });

  it('renders plain URL text and omits project links in print mode', async () => {
    const user = userEvent.setup();
    renderOutputViewer();

    await user.click(screen.getByRole('button', { name: 'Print' }));

    const header = headerElement();
    expect(header).toHaveTextContent(SITE_URL);
    expect(header.querySelector('a')).toBeNull();
    expect(
      screen.queryByRole('link', { name: 'Site' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Repository' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Demo' }),
    ).not.toBeInTheDocument();

    // Project content itself is untouched.
    expect(screen.getByText('Notes on the Engine')).toBeInTheDocument();
    expect(screen.getByText('Notes G, Punch cards')).toBeInTheDocument();
    expect(screen.getByText('Translated Menabrea')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Print' })).toHaveAttribute(
      ARIA_PRESSED,
      'true',
    );
    expect(screen.getByRole('button', { name: 'PDF' })).toHaveAttribute(
      ARIA_PRESSED,
      'false',
    );
  });

  it('restores anchored links when switching back to PDF mode', async () => {
    const user = userEvent.setup();
    renderOutputViewer();

    await user.click(screen.getByRole('button', { name: 'Print' }));
    await user.click(screen.getByRole('button', { name: 'PDF' }));

    expect(screen.getByRole('link', { name: 'Site' })).toHaveAttribute(
      'href',
      SITE_URL,
    );
    expect(
      screen.getByRole('link', { name: 'Repository' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Demo' })).toBeInTheDocument();
  });

  it('honors defaultOutputMode on first render', () => {
    renderOutputViewer({ defaultOutputMode: 'print' });

    expect(headerElement().querySelector('a')).toBeNull();
    expect(headerElement()).toHaveTextContent(SITE_URL);
    expect(
      screen.queryByRole('link', { name: 'Repository' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Print' })).toHaveAttribute(
      ARIA_PRESSED,
      'true',
    );
  });

  it('applies print mode in multi-page rendering', async () => {
    const user = userEvent.setup();
    renderOutputViewer({ mode: 'multi-page' });

    await user.click(screen.getByRole('button', { name: 'Print' }));

    expect(headerElement().querySelector('a')).toBeNull();
    expect(headerElement()).toHaveTextContent(SITE_URL);
    expect(
      screen.queryByRole('link', { name: 'Repository' }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('Notes on the Engine')).toBeInTheDocument();
  });

  it('keeps the selected mode when its own button is clicked again', async () => {
    const user = userEvent.setup();
    renderOutputViewer();

    // Exclusive toggle groups report null on deselect - the guard must
    // keep the current mode instead of clearing the selection.
    await user.click(screen.getByRole('button', { name: 'PDF' }));

    expect(screen.getByRole('button', { name: 'PDF' })).toHaveAttribute(
      ARIA_PRESSED,
      'true',
    );
    expect(screen.getByRole('link', { name: 'Site' })).toHaveAttribute(
      'href',
      SITE_URL,
    );
  });

  it('tags the toggle group and styles its caption for agent hooks', () => {
    const { container } = renderOutputViewer();

    expect(
      container.querySelector('[data-agent-id="output-mode-toggle"]'),
    ).not.toBeNull();

    const caption = screen.getByText(RESUME_OUTPUT_MODE_SPEC_LABELS.group);
    expect(cssRulesFor(caption)).toMatch(/color:\s*rgba?\(/);
  });
});
