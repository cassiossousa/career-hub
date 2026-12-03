import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Application } from '../../services/types/application';
import { renderWithProviders } from '../../test/TestUtils';
import { HubOffers } from './HubOffers';

const application: Application = {
  id: 9,
  jobId: 9,
  portfolioId: 1,
  status: 'offer',
  notes: null,
  appliedAt: '2025-01-10',
  followUpAt: null,
  tags: [],
  statusChangedAt: '2025-01-10T10:00:00.000Z',
  createdAt: '2025-01-09T10:00:00.000Z',
};

describe('HubOffers', () => {
  it('lists offers with status and salary range', async () => {
    renderWithProviders(<HubOffers application={application} />);
    expect(await screen.findByText('Negotiating')).toBeInTheDocument();
    expect(screen.getAllByText(/BRL/).length).toBeGreaterThan(0);
    expect(screen.getByText(/22,000/)).toBeInTheDocument();
  }, 30000);

  it('reveals the create form when Add is clicked', async () => {
    const user = userEvent.setup();
    renderWithProviders(<HubOffers application={application} />);
    await screen.findByText('Negotiating');
    await user.click(screen.getByRole('button', { name: /add/i }));
    expect(await screen.findByLabelText(/currency/i)).toBeInTheDocument();
  }, 30000);
});
