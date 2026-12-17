import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { server } from '../../mocks/server';
import { useCreateOffer } from '../../services/api/offers';
import type { Offer } from '../../services/types/offer';
import { renderWithProviders } from '../../test/TestUtils';
import { OfferForm } from './OfferForm';

const CREATED_OFFER: Offer = {
  id: 1,
  applicationId: 7,
  status: 'received',
  currency: 'BRL',
  salaryMin: null,
  salaryMax: null,
  equityNotes: null,
  benefitsNotes: null,
  decidedAt: null,
  notes: null,
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2025-01-01T00:00:00.000Z',
};

function captureOfferPosts(): unknown[] {
  const bodies: unknown[] = [];
  server.use(
    http.post('/api/applications/7/offers', async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json(CREATED_OFFER, { status: 201 });
    }),
  );
  return bodies;
}

function OfferFormHarness() {
  const createMutation = useCreateOffer(7);
  return <OfferForm createMutation={createMutation} onDone={() => {}} />;
}

function field(label: string): HTMLElement {
  return screen.getByLabelText(label);
}

describe('OfferForm', () => {
  it('posts a fully populated offer payload', async () => {
    const user = userEvent.setup();
    const bodies = captureOfferPosts();
    renderWithProviders(<OfferFormHarness />);

    await user.type(field('Currency'), 'brl');
    fireEvent.change(field('Salary min'), { target: { value: '1000' } });
    fireEvent.change(field('Salary max'), { target: { value: '2000' } });
    await user.type(field('Equity'), '  0.1%  ');
    await user.type(field('Benefits'), 'health');
    fireEvent.change(field('Decision date'), {
      target: { value: '2025-05-01' },
    });
    await user.type(field('Notes'), 'signed Friday');
    await user.click(screen.getByRole('button', { name: 'Add offer' }));

    await waitFor(() => {
      expect(bodies).toHaveLength(1);
    });
    expect(bodies[0]).toEqual({
      currency: 'BRL',
      status: 'received',
      salaryMin: 1000,
      salaryMax: 2000,
      equityNotes: '0.1%',
      benefitsNotes: 'health',
      decidedAt: '2025-05-01T00:00:00.000Z',
      notes: 'signed Friday',
    });
  }, 30000);

  it('omits empty compensation and timing fields', async () => {
    const user = userEvent.setup();
    const bodies = captureOfferPosts();
    renderWithProviders(<OfferFormHarness />);

    await user.type(field('Currency'), 'USD');
    await user.type(field('Equity'), '   ');
    await user.click(screen.getByRole('button', { name: 'Add offer' }));

    await waitFor(() => {
      expect(bodies).toHaveLength(1);
    });
    expect(bodies[0]).toEqual({ currency: 'USD', status: 'received' });
  }, 30000);

  it('drops non-finite salary input instead of posting Infinity', async () => {
    const user = userEvent.setup();
    const bodies = captureOfferPosts();
    renderWithProviders(<OfferFormHarness />);

    await user.type(field('Currency'), 'EUR');
    fireEvent.change(field('Salary min'), { target: { value: '1e999' } });
    await user.click(screen.getByRole('button', { name: 'Add offer' }));

    await waitFor(() => {
      expect(bodies).toHaveLength(1);
    });
    expect(bodies[0]).toEqual({ currency: 'EUR', status: 'received' });
  }, 30000);

  it('posts the selected offer status', async () => {
    const user = userEvent.setup();
    const bodies = captureOfferPosts();
    renderWithProviders(<OfferFormHarness />);

    await user.type(field('Currency'), 'USD');
    await user.click(screen.getByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: 'Accepted' }));
    await user.click(screen.getByRole('button', { name: 'Add offer' }));

    await waitFor(() => {
      expect(bodies).toHaveLength(1);
    });
    expect(bodies[0]).toEqual({ currency: 'USD', status: 'accepted' });
  }, 30000);

  it('rejects an invalid currency without calling the API', async () => {
    const user = userEvent.setup();
    const bodies = captureOfferPosts();
    renderWithProviders(<OfferFormHarness />);

    await user.type(field('Currency'), 'USDT');
    await user.click(screen.getByRole('button', { name: 'Add offer' }));

    expect(
      await screen.findByText('Currency must be a 3-letter code (e.g. BRL).'),
    ).toBeInTheDocument();
    expect(bodies).toHaveLength(0);
  }, 30000);
});
