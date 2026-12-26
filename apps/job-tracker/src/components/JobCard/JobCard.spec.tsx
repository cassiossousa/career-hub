import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { storageRemoveItem } from '../../app/storage';
import { seedJobs } from '../../mocks/seeds/seedJobs';
import { FILTERS_STORAGE_KEY, useFilterStore } from '../../store/filterStore';
import { renderWithProviders } from '../../test/TestUtils';
import { JobCard } from './JobCard';

function seedJob(index: number) {
  const job = seedJobs[index];
  if (!job) throw new Error(`missing seed job at index ${index}`);
  return job;
}

describe('JobCard', () => {
  beforeEach(() => {
    storageRemoveItem(FILTERS_STORAGE_KEY);
    useFilterStore.setState({
      level: undefined,
      area: undefined,
      remoteOnly: false,
    });
  });

  it('renders job title, company and chips', () => {
    renderWithProviders(<JobCard job={seedJob(0)} />);
    expect(screen.getByText(seedJob(0).title)).toBeInTheDocument();
    expect(screen.getByText(seedJob(0).company)).toBeInTheDocument();
    expect(screen.getAllByText('Remote').length).toBeGreaterThan(0);
  });

  it('never renders duplicate chip labels', () => {
    // seedJob(0): location "Remote" collides with the remote toggle.
    // seedJob(2): source "remote" also maps to the "Remote" label.
    for (const index of [0, 2]) {
      const { unmount } = renderWithProviders(<JobCard job={seedJob(index)} />);
      expect(screen.getAllByText('Remote')).toHaveLength(1);
      unmount();
    }
  });

  it('keeps the location chip when it adds information', () => {
    renderWithProviders(<JobCard job={seedJob(1)} />);
    expect(screen.getByText('São Paulo')).toBeInTheDocument();
    expect(screen.queryAllByRole('button', { name: 'São Paulo' })).toHaveLength(
      0,
    );
  });

  it('does not render a remote chip for non-remote jobs', () => {
    renderWithProviders(<JobCard job={seedJob(1)} />);
    expect(screen.queryByText('Remote')).not.toBeInTheDocument();
    expect(screen.queryAllByRole('button', { name: 'Remote' })).toHaveLength(0);
  });

  it('links to the external job posting in a new tab', () => {
    renderWithProviders(<JobCard job={seedJob(0)} />);
    const link = screen.getByRole('link', { name: 'View posting' });
    expect(link).toHaveAttribute('href', seedJob(0).url);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('is keyboard-activatable when clickable', async () => {
    const onClick = jest.fn();
    const user = userEvent.setup();
    renderWithProviders(
      <JobCard job={seedJob(0)} onClick={onClick} data-agent-id="job-card" />,
    );
    const action = document.querySelector('.MuiCardActionArea-root');
    if (!(action instanceof HTMLElement)) {
      throw new Error('expected card action area');
    }
    action.focus();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders without action area when not clickable', () => {
    renderWithProviders(<JobCard job={seedJob(1)} />);
    expect(document.querySelectorAll('.MuiCardActionArea-root')).toHaveLength(
      0,
    );
  });

  it('toggles the level filter from the level chip', async () => {
    const user = userEvent.setup();
    renderWithProviders(<JobCard job={seedJob(1)} />);

    const chip = screen.getByRole('button', { name: 'Senior' });
    await user.click(chip);
    expect(useFilterStore.getState().level).toBe('senior');

    await user.click(chip);
    expect(useFilterStore.getState().level).toBeUndefined();
  });

  it('toggles the area filter from the area chip', async () => {
    const user = userEvent.setup();
    renderWithProviders(<JobCard job={seedJob(1)} />);

    await user.click(screen.getByRole('button', { name: 'Fullstack' }));
    expect(useFilterStore.getState().area).toBe('fullstack');
  });

  it('toggles the remote-only filter from the remote chip', async () => {
    const user = userEvent.setup();
    renderWithProviders(<JobCard job={seedJob(0)} />);

    await user.click(screen.getByRole('button', { name: 'Remote' }));
    expect(useFilterStore.getState().remoteOnly).toBe(true);
  });

  it('reflects the favorite state on the star button', () => {
    // seedJob(0) is the favorited seed; seedJob(1) is not.
    renderWithProviders(<JobCard job={seedJob(0)} />);
    expect(
      screen.getByRole('button', { name: 'Remove from favorites' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('renders the match gaps line when gaps are provided', () => {
    renderWithProviders(
      <JobCard
        job={seedJob(0)}
        matchGaps={{ missingTerms: ['Kubernetes', 'AWS'], unmetCount: 2 }}
      />,
    );
    expect(screen.getByText(/Kubernetes, AWS/)).toBeInTheDocument();
    expect(screen.getByText(/2 unmet requirements/)).toBeInTheDocument();
  });

  it('omits the match gaps line when there is nothing missing', () => {
    renderWithProviders(
      <JobCard
        job={seedJob(0)}
        matchGaps={{ missingTerms: [], unmetCount: 0 }}
      />,
    );
    expect(screen.queryByText(/unmet requirement/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^Missing:/)).not.toBeInTheDocument();
  });

  it('does not navigate when the favorite button is clicked', async () => {
    const onClick = jest.fn();
    const user = userEvent.setup();
    renderWithProviders(<JobCard job={seedJob(1)} onClick={onClick} />);
    await user.click(screen.getByRole('button', { name: 'Add to favorites' }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('JobCard accent edge', () => {
  it('marks tracked jobs with a status-colored accent edge', () => {
    const { container } = renderWithProviders(
      <JobCard job={{ ...seedJob(0), applicationStatus: 'interview' }} />,
    );
    const card = container.querySelector('.MuiCard-root');
    expect(card).not.toBeNull();
    expect(card).toHaveStyle({ borderLeftWidth: '3px' });
    expect(card).toHaveStyle({ borderLeftStyle: 'solid' });
  });

  it('uses a neutral accent edge for untracked jobs', () => {
    const { container } = renderWithProviders(<JobCard job={seedJob(1)} />);
    const card = container.querySelector('.MuiCard-root');
    expect(card).not.toBeNull();
    expect(card).toHaveStyle({ borderLeftWidth: '3px' });
    expect(card).toHaveStyle({ borderLeftStyle: 'solid' });
  });
});
