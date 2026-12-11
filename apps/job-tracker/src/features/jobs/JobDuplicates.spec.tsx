import { screen, waitFor } from '@testing-library/react';
import { mockApiJson, renderWithProviders } from '../../test/TestUtils';
import { JobDuplicates } from './JobDuplicates';

describe('JobDuplicates', () => {
  it('renders nothing when there are no duplicate groups', async () => {
    mockApiJson('get', '/api/jobs/duplicates', { groups: [] });
    const { container } = renderWithProviders(<JobDuplicates />);
    // Give both queries a chance to resolve; the card must stay absent.
    await waitFor(() => {
      expect(container.querySelectorAll('.MuiCard-root')).toHaveLength(0);
    });
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });
    expect(container.querySelectorAll('.MuiCard-root')).toHaveLength(0);
  });

  it('lists duplicate clusters with resolved job labels', async () => {
    mockApiJson('get', '/api/jobs/duplicates', {
      groups: [{ canonicalKey: 'acme|engineer', jobIds: [1, 2] }],
    });
    renderWithProviders(<JobDuplicates />);
    expect(
      await screen.findByText('Possible duplicate postings'),
    ).toBeInTheDocument();
    // Job ids resolve against the fetched jobs page when available.
    await screen.findAllByText(/-/);
    // Each duplicate posting renders as a small outlined StatusChip.
    await waitFor(() => {
      expect(
        document.querySelectorAll('.MuiChip-outlined.MuiChip-sizeSmall').length,
      ).toBeGreaterThan(0);
    });
  });
});
