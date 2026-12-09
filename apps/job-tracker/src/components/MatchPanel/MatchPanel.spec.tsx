// @regression-guard: MatchPanel renders per-algorithm score chips plus the hybrid breakdown, the portfolio-required notice on uniform not_found, and error alerts on failures.
import { screen } from '@testing-library/react';
import { routePaths } from '../../app/routePaths';
import { mockApiJson, renderWithProviders } from '../../test/TestUtils';
import { MatchPanel } from './MatchPanel';

const MATCH_PATH = '/api/jobs/:id/match';

describe('MatchPanel', () => {
  it('renders a score chip per algorithm and the hybrid breakdown', async () => {
    renderWithProviders(<MatchPanel jobId={1} />);
    expect(await screen.findByText(/Keyword: \d+%/)).toBeInTheDocument();
    expect(screen.getByText(/TF-IDF: \d+%/)).toBeInTheDocument();
    expect(screen.getByText(/Hybrid: \d+%/)).toBeInTheDocument();
    expect(screen.getByText(/Match score/)).toBeInTheDocument();
    expect(screen.getByText(/Score breakdown/)).toBeInTheDocument();
  }, 30000);

  it('shows the portfolio-required notice when every algorithm 404s', async () => {
    mockApiJson(
      'get',
      MATCH_PATH,
      { error: { code: 'not_found', message: 'Portfolio not found' } },
      404,
    );
    renderWithProviders(<MatchPanel jobId={1} />);
    expect(
      await screen.findByText(/Match scores need a portfolio document/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Set up portfolio' }),
    ).toHaveAttribute('href', routePaths.portfolio);
  }, 30000);

  it('shows error alerts when the match queries fail', async () => {
    mockApiJson(
      'get',
      MATCH_PATH,
      { error: { code: 'upstream', message: 'Matcher unavailable' } },
      500,
    );
    renderWithProviders(<MatchPanel jobId={1} />);
    expect(await screen.findAllByText('Matcher unavailable')).toHaveLength(3);
    expect(screen.queryByText(/Score breakdown/)).not.toBeInTheDocument();
  }, 30000);
});
