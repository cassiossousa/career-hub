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
  });
});
