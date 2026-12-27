import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { PageHeader } from './PageHeader';

/** Emotion inserts the responsive rules into <style> tags that jsdom's
 * getComputedStyle never evaluates - assert the emitted CSS text instead. */
function emotionCssText(element: Element | null): string {
  const token = element?.className
    .split(' ')
    .find((name) => name.startsWith('css-'));
  if (!token) return '';
  const matches: string[] = [];
  const visit = (rules: CSSRuleList) => {
    for (const rule of Array.from(rules)) {
      if (rule.cssText.includes(token)) matches.push(rule.cssText);
      if ('cssRules' in rule) {
        visit((rule as CSSGroupingRule).cssRules);
      }
    }
  };
  for (const sheet of Array.from(document.styleSheets)) {
    visit(sheet.cssRules);
  }
  return matches.join('\n');
}

describe('PageHeader', () => {
  it('renders the title as the page heading', () => {
    render(<PageHeader title="Jobs" />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Jobs' }),
    ).toBeInTheDocument();
  });

  it('renders an optional subtitle and actions', () => {
    render(
      <PageHeader
        title="Applications"
        subtitle="Track your pipeline"
        actions={<button type="button">Add</button>}
      />,
    );

    expect(screen.getByText('Track your pipeline')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
  });

  it('omits the subtitle and actions rows when not provided', () => {
    const { container } = render(<PageHeader title="Facts" />);

    expect(container.querySelectorAll('p')).toHaveLength(0);
    expect(container.firstElementChild?.childElementCount).toBe(1);
  });

  it('lays out the heading row and actions cluster', () => {
    const { container } = render(
      <PageHeader
        title="Jobs"
        subtitle="All roles"
        actions={<button type="button">Add</button>}
      />,
    );

    const root = container.firstElementChild;
    expect(root).toHaveStyle({
      'flex-direction': 'column',
      'justify-content': 'space-between',
    });
    expect(root?.childElementCount).toBe(2);

    const rootCss = emotionCssText(root);
    expect(rootCss).toContain('flex-direction: column');
    expect(rootCss).toContain('flex-direction: row');
    expect(rootCss).toContain('align-items: flex-start');
    expect(rootCss).toContain('align-items: center');

    const titleBlock = root?.firstElementChild;
    expect(titleBlock).toHaveStyle({ 'min-width': '0' });

    const actionButton = screen.getByRole('button', { name: 'Add' });
    expect(actionButton.parentElement).toHaveStyle({
      'align-items': 'center',
      'flex-wrap': 'wrap',
    });
  });
});
