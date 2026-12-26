import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw/http';
import { ToastHost } from '../../components/ToastHost/ToastHost';
import { server } from '../../mocks/server';
import { useToastStore } from '../../store/toastStore';
import {
  expectErrorWithRetry,
  mockApiJson,
  renderWithProviders,
} from '../../test/TestUtils';
import { ApplicationList } from './ApplicationList';

beforeEach(() => {
  useToastStore.setState({ toasts: [] });
});

async function expandToLoaded() {
  await screen.findByText('Applications', {}, { timeout: 8000 });
  await waitFor(() => {
    expect(screen.getAllByRole('checkbox').length).toBeGreaterThan(0);
  });
}

describe('ApplicationList', () => {
  it('renders application rows with status chips by default', async () => {
    renderWithProviders(<ApplicationList />);
    await expandToLoaded();
    expect(screen.getAllByText('Applied').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Screening').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Saved').length).toBeGreaterThan(0);
  }, 30000);

  it('switches to the kanban board view', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ApplicationList />);
    await expandToLoaded();
    await user.click(screen.getByRole('button', { name: 'Board' }));
    await waitFor(() => {
      expect(screen.getAllByText('Interview').length).toBeGreaterThan(0);
    });
    expect(screen.getByText('Offer')).toBeInTheDocument();
  }, 30000);

  it('bulk-moves selected applications and offers undo', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <ApplicationList />
        <ToastHost />
      </>,
    );
    await expandToLoaded();

    // header checkbox is index 0; second seeded row is 'screening',
    // so 'applied' is a real move
    const checkbox = screen.getAllByRole('checkbox')[2];
    if (!checkbox) throw new Error('expected selection checkbox');
    await user.click(checkbox);
    expect(await screen.findByText('1 selected')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Move selected' }));
    expect(
      await screen.findByRole('button', { name: 'Undo' }, { timeout: 8000 }),
    ).toBeInTheDocument();
  }, 60000);

  it('asks for a reason before rejecting an application', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ApplicationList />);
    await expandToLoaded();

    const selects = screen.getAllByRole('combobox');
    const statusSelect = selects[selects.length - 1];
    if (!statusSelect) throw new Error('expected status select');
    await user.click(statusSelect);
    await user.click(await screen.findByRole('option', { name: 'Rejected' }));

    const dialog = await screen.findByRole('dialog');
    const reasonField = within(dialog).getByLabelText(/reason/i);
    await user.type(reasonField, 'Not a fit');
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    await waitFor(() => {
      expect(screen.getAllByText('Rejected').length).toBeGreaterThan(0);
    });
  }, 60000);

  it('exports applications as CSV and JSON', async () => {
    const user = userEvent.setup();
    const createUrl = jest.fn(() => 'blob:mock');
    const revokeUrl = jest.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      value: createUrl,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: revokeUrl,
      configurable: true,
      writable: true,
    });
    const click = jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    renderWithProviders(<ApplicationList />);
    await expandToLoaded();
    await user.click(screen.getByRole('button', { name: 'Export CSV' }));
    await user.click(screen.getByRole('button', { name: 'Export JSON' }));

    expect(createUrl).toHaveBeenCalledTimes(2);
    expect(click).toHaveBeenCalledTimes(2);
    expect(revokeUrl).toHaveBeenCalledTimes(2);
    jest.restoreAllMocks();
    Reflect.deleteProperty(URL, 'createObjectURL');
    Reflect.deleteProperty(URL, 'revokeObjectURL');
  }, 30000);

  it('offers a browse-jobs CTA when there are no applications', async () => {
    mockApiJson('get', '/api/applications', {
      applications: [],
      total: 0,
    });
    renderWithProviders(<ApplicationList />);

    expect(
      await screen.findByText('No applications found.'),
    ).toBeInTheDocument();
    const cta = screen.getByRole('link', { name: 'Browse job openings' });
    expect(cta).toHaveAttribute('href', '/jobs');
  }, 30000);

  it('shows an error state when loading fails', async () => {
    mockApiJson(
      'get',
      '/api/applications',
      { error: { code: 'UPSTREAM', message: 'Applications unavailable' } },
      500,
    );
    renderWithProviders(<ApplicationList />);
    await expectErrorWithRetry('Applications unavailable');
  });

  it('offers every pipeline status in the status filter', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ApplicationList />);
    await expandToLoaded();

    // First combobox in the toolbar is the status filter.
    const statusFilter = screen.getAllByRole('combobox')[0];
    if (!statusFilter) throw new Error('expected status filter combobox');
    await user.click(statusFilter);
    const options = await screen.findAllByRole('option');
    expect(options).toHaveLength(9);
    expect(
      options.filter((option) => option.textContent === 'All'),
    ).toHaveLength(1);
  }, 30000);
});

describe('ApplicationList overlays', () => {
  it('closes the reject dialog without advancing on cancel', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ApplicationList />);
    await expandToLoaded();

    const selects = screen.getAllByRole('combobox');
    const statusSelect = selects[selects.length - 1];
    if (!statusSelect) throw new Error('expected status select');
    await user.click(statusSelect);
    await user.click(await screen.findByRole('option', { name: 'Rejected' }));

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  }, 60000);

  it('shows an action error alert and dismisses it', async () => {
    const user = userEvent.setup();
    server.use(
      http.patch('/api/applications/:id', () =>
        HttpResponse.json(
          { error: { code: 'UPSTREAM', message: 'Update unavailable' } },
          { status: 500 },
        ),
      ),
    );
    renderWithProviders(<ApplicationList />);
    await expandToLoaded();

    const checkbox = screen.getAllByRole('checkbox')[2];
    if (!checkbox) throw new Error('expected selection checkbox');
    await user.click(checkbox);
    await user.click(screen.getByRole('button', { name: 'Move selected' }));

    const alert = await screen.findByRole('alert');
    await user.click(within(alert).getByRole('button', { name: 'Close' }));
    await waitFor(() => {
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  }, 60000);
});
