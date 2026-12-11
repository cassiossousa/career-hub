import { screen } from '@testing-library/react';
import { seedJobs } from '../../mocks/seeds/seedJobs';
import type { Job } from '../../services/types/job';
import { renderWithProviders } from '../../test/TestUtils';
import { JobAgeBadge } from './JobAgeBadge';

function jobWithPostedAt(postedAt: string | null): Job {
  const base = seedJobs[0];
  if (!base) throw new Error('missing seed job');
  return { ...base, postedAt };
}

describe('JobAgeBadge', () => {
  it('renders nothing when postedAt is missing', () => {
    const { container } = renderWithProviders(
      <JobAgeBadge job={jobWithPostedAt(null)} />,
    );
    expect(container).toBeEmptyDOMElement();
    expect(container.innerHTML).toBe('');
  });

  it('shows Today for a job posted today', () => {
    renderWithProviders(
      <JobAgeBadge job={jobWithPostedAt(new Date().toISOString())} />,
    );
    const chip = screen.getByText('Today').closest('.MuiChip-root');
    expect(chip).toHaveClass('MuiChip-colorSuccess');
  });

  it('shows days ago for recent jobs', () => {
    const threeDaysAgo = new Date(Date.now() - 3 * 86400000).toISOString();
    renderWithProviders(<JobAgeBadge job={jobWithPostedAt(threeDaysAgo)} />);
    const chip = screen.getByText('3d ago').closest('.MuiChip-root');
    expect(chip).toHaveClass('MuiChip-colorSuccess');
  });

  it('shows weeks ago for jobs older than a week', () => {
    const twentyDaysAgo = new Date(Date.now() - 20 * 86400000).toISOString();
    renderWithProviders(<JobAgeBadge job={jobWithPostedAt(twentyDaysAgo)} />);
    const chip = screen.getByText('2w ago').closest('.MuiChip-root');
    expect(chip).toHaveClass('MuiChip-colorWarning');
  });
});
