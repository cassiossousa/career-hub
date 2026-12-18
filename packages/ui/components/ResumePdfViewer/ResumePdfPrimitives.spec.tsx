import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import {
  BulletList,
  ResumeEntry,
  ResumeEntrySection,
  ResumePdfSection,
  SeparatedLinkList,
} from './ResumePdfPrimitives';

const SECONDARY_COLOR = 'rgba(0, 0, 0, 0.6)';
const URL_A = 'https://a.example';
const URL_B = 'https://b.example';

describe('ResumePdfSection', () => {
  it('keeps the title glued to the first content when printing', () => {
    const { container } = render(
      <ResumePdfSection title="Experience">
        <div>entry</div>
      </ResumePdfSection>,
    );

    const title = screen.getByRole('heading', { name: 'Experience' });
    const titleBlock = title.parentElement as HTMLElement;
    const style = getComputedStyle(titleBlock);
    expect(style.breakInside).toBe('avoid');
    expect(style.breakAfter).toBe('avoid');
    expect(container.querySelector('section')).toBeInTheDocument();
  });
});

describe('SeparatedLinkList', () => {
  const items = [
    { href: URL_A, label: 'Alpha' },
    { href: URL_B, label: 'Beta' },
  ];

  it('renders nothing when there are no items', () => {
    const { container } = render(<SeparatedLinkList items={[]} />);

    expect(container).toBeEmptyDOMElement();
  });

  it('separates links with a dash and stays left-aligned by default', () => {
    render(<SeparatedLinkList items={items} />);

    const separator = screen.getByText('-');
    expect(separator).toBeInTheDocument();
    expect(getComputedStyle(separator).color).toBe(SECONDARY_COLOR);

    const row = screen.getByRole('link', { name: 'Alpha' })
      .parentElement as HTMLElement;
    const style = getComputedStyle(row);
    expect(style.alignItems).toBe('center');
    expect(style.flexWrap).toBe('wrap');
    expect(style.justifyContent).not.toBe('center');
  });

  it('centers the row when centered is set', () => {
    render(<SeparatedLinkList items={items} centered />);

    const row = screen.getByRole('link', { name: 'Alpha' })
      .parentElement as HTMLElement;
    expect(getComputedStyle(row).justifyContent).toBe('center');
  });

  it('carries the destination URL in a print-only suffix', () => {
    const { container } = render(<SeparatedLinkList items={items} />);

    const link = screen.getByRole('link', { name: /Alpha/ });
    expect(link).toHaveTextContent('Alpha (https://a.example)');

    const suffix = container.querySelector('[data-print-url]');
    expect(suffix).not.toBeNull();
    expect(getComputedStyle(suffix as HTMLElement).display).toBe('none');
  });

  it('omits the URL suffix when the label already is the URL', () => {
    render(<SeparatedLinkList items={[{ href: URL_A, label: URL_A }]} />);

    const link = screen.getByRole('link', { name: URL_A });
    expect(link).not.toHaveTextContent('(https://a.example)');
    expect(document.querySelector('[data-print-url]')).toBeNull();
  });

  it('renders destinations as plain text without anchors when linkStyle is plain', () => {
    render(<SeparatedLinkList items={items} linkStyle="plain" />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText(URL_A)).toBeInTheDocument();
    expect(screen.getByText(URL_B)).toBeInTheDocument();
    expect(screen.getByText('-')).toBeInTheDocument();
    expect(document.querySelector('[data-print-url]')).toBeNull();
  });
});

describe('BulletList', () => {
  it('renders nothing for an empty list', () => {
    const { container } = render(<BulletList items={[]} />);

    expect(container).toBeEmptyDOMElement();
  });

  it('renders items as a compact bulleted list', () => {
    const { container } = render(<BulletList items={['one', 'two']} />);

    const list = container.querySelector('ul') as HTMLElement;
    expect(list).toBeInTheDocument();
    const style = getComputedStyle(list);
    expect(style.marginTop).toBe('0px');
    expect(style.paddingLeft).toBe('20px');

    const item = container.querySelector('li') as HTMLElement;
    expect(getComputedStyle(item).fontSize).toBe('0.875rem');
    expect(container).toHaveTextContent('one');
    expect(container).toHaveTextContent('two');
  });
});

describe('ResumeEntry', () => {
  it('renders title, subtitle and joined meta', () => {
    render(
      <ResumeEntry title="Role" subtitle="Company" meta={['London', '2020']}>
        <p>body</p>
      </ResumeEntry>,
    );

    expect(screen.getByRole('heading', { name: 'Role' })).toBeInTheDocument();
    expect(screen.getByText('Company')).toBeInTheDocument();
    expect(screen.getByText('London | 2020')).toBeInTheDocument();
    expect(screen.getByText('body')).toBeInTheDocument();
  });

  it('drops empty meta parts before joining', () => {
    render(
      <ResumeEntry title="Role" meta={[undefined, 'London', '2020']}>
        <p>body</p>
      </ResumeEntry>,
    );

    expect(screen.getByText('London | 2020')).toBeInTheDocument();
    expect(screen.queryByText(/undefined/)).not.toBeInTheDocument();
  });

  it('omits subtitle and meta lines when absent', () => {
    const { container } = render(
      <ResumeEntry title="Role" meta={[undefined]} />,
    );

    const header = container.querySelector('header') as HTMLElement;
    expect(header.textContent).toBe('Role');
    expect(container.querySelectorAll('p')).toHaveLength(0);
  });

  it('styles the entry blocks for print safety', () => {
    const { container } = render(
      <ResumeEntry title="Role" subtitle="Company" meta={['2020']}>
        <p>body</p>
      </ResumeEntry>,
    );

    const article = container.querySelector('article') as HTMLElement;
    expect(getComputedStyle(article).breakInside).toBe('avoid');

    const title = screen.getByRole('heading', { name: 'Role' });
    expect(getComputedStyle(title).fontWeight).toBe('700');

    const subtitle = screen.getByText('Company');
    expect(getComputedStyle(subtitle).marginTop).toBe('-4px');

    const meta = screen.getByText('2020');
    const metaStyle = getComputedStyle(meta);
    expect(metaStyle.color).toBe(SECONDARY_COLOR);
    expect(metaStyle.marginTop).toBe('1px');

    const body = screen.getByText('body').parentElement as HTMLElement;
    expect(getComputedStyle(body).marginTop).toBe('4px');
  });
});

describe('ResumeEntrySection', () => {
  const entry = { name: 'entry' };
  const props = {
    title: 'Section',
    entries: [entry],
    entryKey: (item: typeof entry) => item.name,
    renderEntry: (item: typeof entry) => <div>{item.name}</div>,
  };

  it('renders the section title by default', () => {
    render(<ResumeEntrySection {...props} />);

    expect(
      screen.getByRole('heading', { name: 'Section' }),
    ).toBeInTheDocument();
    expect(screen.getByText('entry')).toBeInTheDocument();
  });

  it('renders only entries when bare', () => {
    const { container } = render(<ResumeEntrySection {...props} bare />);

    expect(container.querySelector('section')).not.toBeInTheDocument();
    expect(screen.queryByText('Section')).not.toBeInTheDocument();
    expect(screen.getByText('entry')).toBeInTheDocument();
  });

  it('renders nothing when entries are missing or empty', () => {
    const { container, rerender } = render(
      <ResumeEntrySection {...props} entries={undefined} />,
    );
    expect(container).toBeEmptyDOMElement();

    rerender(<ResumeEntrySection {...props} entries={[]} />);
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByText('Section')).not.toBeInTheDocument();
  });

  it('lays entries out in a two-column grid when columns is 2', () => {
    const { container } = render(
      <ResumeEntrySection
        {...props}
        entries={[entry, { name: 'second' }]}
        columns={2}
      />,
    );

    expect(container.querySelector('.MuiGrid-container')).toBeInTheDocument();
    const item = container.querySelector(
      '.MuiGrid-container > *',
    ) as HTMLElement;
    expect(getComputedStyle(item).display).toBe('flex');
    expect(getComputedStyle(item).flexDirection).toBe('column');
  });
});
