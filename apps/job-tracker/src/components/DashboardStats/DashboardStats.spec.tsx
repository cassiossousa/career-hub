import { fireEvent, screen, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';
import { server } from '../../mocks/server';
import { renderWithProviders } from '../../test/TestUtils';
import { DashboardStats } from './DashboardStats';

describe('DashboardStats', () => {
  it('renders stat cards from the API', async () => {
    renderWithProviders(<DashboardStats />);
    await waitFor(() => {
      expect(screen.getByText('Total Jobs').parentElement).toHaveTextContent(
        /\d/,
      );
    });
    expect(screen.getByText('Jobs This Month')).toBeInTheDocument();
    expect(screen.getByText('Jobs Today')).toBeInTheDocument();
    expect(screen.getByText('Jobs This Week')).toBeInTheDocument();
  });

  it('counts non-terminal applications as active pipeline', async () => {
    server.use(
      http.get('/api/jobs/stats', () =>
        HttpResponse.json({
          total: 7,
          bySource: {},
          byLevel: {},
          byArea: {},
          filtered: {},
          applicationsByStatus: {
            applied: 3,
            interview: 1,
            rejected: 2,
            no_response: 4,
          },
          jobsByAge: {},
        }),
      ),
    );
    renderWithProviders(<DashboardStats />);
    await waitFor(() => {
      expect(
        screen.getByText('Active applications').parentElement,
      ).toHaveTextContent('4');
    });
  });

  it('shows an error state and recovers stats when retry succeeds', async () => {
    let calls = 0;
    server.use(
      http.get('/api/jobs/stats', () => {
        calls += 1;
        if (calls === 1) {
          return HttpResponse.json(
            { error: { code: 'UPSTREAM', message: 'Stats unavailable' } },
            { status: 500 },
          );
        }
        return HttpResponse.json({
          total: 7,
          bySource: {},
          byLevel: {},
          byArea: {},
          filtered: {},
          applicationsByStatus: {},
          jobsByAge: { '<1d': 2 },
        });
      }),
    );
    renderWithProviders(<DashboardStats />);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Stats unavailable',
    );
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Total Jobs').parentElement).toHaveTextContent('7');
    expect(screen.getByText('Jobs Today').parentElement).toHaveTextContent('2');
  });
});
