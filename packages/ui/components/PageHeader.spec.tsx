import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { PageHeader } from './PageHeader';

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

    const titleBlock = root?.firstElementChild;
    expect(titleBlock).toHaveStyle({ 'min-width': '0' });

    const actionButton = screen.getByRole('button', { name: 'Add' });
    expect(actionButton.parentElement).toHaveStyle({
      'align-items': 'center',
      'flex-wrap': 'wrap',
    });
  });
});
