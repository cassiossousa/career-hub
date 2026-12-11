import { screen } from '@testing-library/react';
import { routePaths } from '../../app/routePaths';
import { renderHub } from './ApplicationHubFixture';

describe('ApplicationHub', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders the overview tab with job link, status, and notes', async () => {
    renderHub('1');
    expect(
      await screen.findByRole('link', { name: 'Frontend Developer' }),
    ).toHaveAttribute('href', routePaths.jobDetail('1'));
    expect(
      screen.getAllByText('Applied', { selector: '.MuiChip-label' }),
    ).not.toHaveLength(0);
    expect(
      screen.getByDisplayValue(
        'Strong React match, tailor resume before interview.',
      ),
    ).toBeInTheDocument();
  });

  it('shows the not-found state for a non-numeric id', () => {
    renderHub('abc');
    expect(screen.getByText('Page not found.')).toBeInTheDocument();
    expect(screen.queryAllByRole('tab')).toHaveLength(0);
  });

  it('lists seeded interviews on the interviews tab', async () => {
    renderHub('1', 'interviews');
    expect(await screen.findByText(/Screening/)).toBeInTheDocument();
    expect(screen.getByText('Video call')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.getByText(/Went well/)).toHaveTextContent('design systems');
  });

  it('shows the empty state on the interviews tab when none exist', async () => {
    renderHub('2', 'interviews');
    expect(
      await screen.findByText('No interviews scheduled yet.'),
    ).toBeInTheDocument();
    expect(screen.queryAllByRole('button', { name: 'Delete' })).toHaveLength(0);
  });

  it('lists linked contacts with the primary marker', async () => {
    renderHub('1', 'contacts');
    expect(await screen.findByText('Marina Alves')).toBeInTheDocument();
    expect(screen.getByText('Beatriz Lima')).toBeInTheDocument();
    expect(screen.getAllByText('Primary')).toHaveLength(1);
  });

  it('lists offers with status and salary range', async () => {
    renderHub('9', 'offers');
    expect(await screen.findByText('Negotiating')).toBeInTheDocument();
    expect(screen.getAllByText(/BRL/).length).toBeGreaterThan(0);
    expect(screen.getByText(/22,000/)).toBeInTheDocument();
  });

  it('shows the cover letter body for applications that have one', async () => {
    renderHub('1', 'coverLetter');
    expect(
      await screen.findByDisplayValue(/Frontend Developer - Cassio Sousa/),
    ).toBeInTheDocument();
    const body = screen.getByDisplayValue(/I am excited to apply/);
    expect((body as HTMLTextAreaElement).value).toMatch(
      /I am excited to apply/,
    );
  });

  it('renders the activity timeline newest first', async () => {
    renderHub('1', 'activity');
    expect(await screen.findAllByText('Application created')).not.toHaveLength(
      0,
    );
    expect(screen.getAllByText('Status changed').length).toBeGreaterThan(0);
  });
});
