import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { storageRemoveItem } from '../../app/storage';
import { UI_STORAGE_KEY, useUIStore } from '../../store/uiStore';
import { mockApiJson, renderWithProviders } from '../../test/TestUtils';
import { SettingsEditor } from './SettingsEditor';

type TestUser = ReturnType<typeof userEvent.setup>;

async function saveAndExpectSuccess(user: TestUser) {
  await user.click(screen.getByRole('button', { name: /^save$/i }));
  await waitFor(() => {
    expect(screen.getByText('Saved')).toBeInTheDocument();
  });
}

describe('SettingsEditor', () => {
  beforeEach(() => {
    storageRemoveItem(UI_STORAGE_KEY);
    useUIStore.setState({ recommendationMinMatchScore: null });
  });

  it('renders the profile filters form from the portfolio', async () => {
    renderWithProviders(<SettingsEditor />);
    expect(await screen.findByText('Profile job filters')).toBeInTheDocument();
    expect(screen.getByLabelText(/remote only/i)).not.toBeChecked();
    expect(screen.getByLabelText(/locations/i)).toBeInTheDocument();
  });

  it('saves edited filters and shows success feedback', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SettingsEditor />);
    const remoteSwitch = await screen.findByLabelText(/remote only/i);
    await user.click(remoteSwitch);
    await saveAndExpectSuccess(user);
  }, 30000);

  it('parses comma-separated locations on save', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SettingsEditor />);
    const locations = await screen.findByLabelText(/locations/i);
    await user.type(locations, 'São Paulo, Rio');
    await saveAndExpectSuccess(user);
  }, 30000);

  it('shows an empty state when the portfolio is missing', async () => {
    mockApiJson(
      'get',
      '/api/portfolio',
      { error: { code: 'not_found', message: 'Portfolio not found' } },
      404,
    );
    renderWithProviders(<SettingsEditor />);
    expect(
      await screen.findByText(/create your portfolio document first/i),
    ).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /open portfolio/i });
    expect(link).toHaveAttribute('href', '/portfolio');
  });

  it('shows the empty state when the portfolio has no documents', async () => {
    mockApiJson('get', '/api/portfolio', {
      id: 1,
      filters: {
        levels: [],
        areas: [],
        locations: [],
        remoteOnly: false,
      },
      documents: {},
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z',
    });
    renderWithProviders(<SettingsEditor />);
    expect(
      await screen.findByText(/create your portfolio document first/i),
    ).toBeInTheDocument();
    expect(screen.queryAllByRole('button', { name: /^save$/i })).toHaveLength(
      0,
    );
  });

  it('updates the recommendation minimum match score from the prefs card', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SettingsEditor />);

    const select = await screen.findByLabelText(/minimum match/i);
    await user.click(select);
    await user.click(await screen.findByRole('option', { name: /50%/ }));

    await waitFor(() => {
      expect(useUIStore.getState().recommendationMinMatchScore).toBe(50);
    });

    await user.click(select);
    await user.click(await screen.findByRole('option', { name: /any match/i }));

    await waitFor(() => {
      expect(useUIStore.getState().recommendationMinMatchScore).toBeNull();
    });
  }, 30000);
});
