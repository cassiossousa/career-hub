import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { seedApplications } from '../../mocks/seeds/seedApplications';
import { seedJobs } from '../../mocks/seeds/seedJobs';
import { useUIStore } from '../../store/uiStore';
import { mockApiJson, renderWithProviders } from '../../test/TestUtils';
import { CommandPalette } from './CommandPalette';
import { CommandPaletteHost } from './CommandPaletteHost';

// The wire schema requires the application-link fields that the mock list
// handler injects via withApplication; raw seeds lack them.
const JOBS = seedJobs.slice(0, 3).map((job) => ({
  ...job,
  applicationId: null,
  applicationStatus: null,
}));
const APPLICATIONS = seedApplications.slice(0, 3);

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location-probe">{location.pathname}</div>;
}

function renderPalette() {
  return renderWithProviders(
    <>
      <CommandPalette />
      <LocationProbe />
    </>,
  );
}

function renderHost() {
  return renderWithProviders(
    <>
      <CommandPaletteHost />
      <LocationProbe />
    </>,
  );
}

function pressCtrlK() {
  fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
}

beforeEach(() => {
  useUIStore.setState({
    isCommandPaletteOpen: false,
    isManualJobFormOpen: false,
  });
  mockApiJson('get', '/api/jobs', { jobs: JOBS, total: JOBS.length });
  mockApiJson('get', '/api/applications', {
    applications: APPLICATIONS,
    total: APPLICATIONS.length,
  });
});

describe('CommandPaletteHost', () => {
  it('opens the palette on Ctrl+K and closes it on a second press', async () => {
    renderHost();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    pressCtrlK();
    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    pressCtrlK();
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('also opens on Cmd+K and ignores a plain k press', async () => {
    renderHost();

    fireEvent.keyDown(window, { key: 'k' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'k', metaKey: true });
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('closes on Escape', async () => {
    renderHost();
    pressCtrlK();
    const dialog = await screen.findByRole('dialog');

    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});

describe('CommandPalette', () => {
  it('lists pages and actions before any search', async () => {
    renderPalette();

    expect(
      await screen.findByRole('option', { name: /dashboard/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: /job openings/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: /add job/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: /switch to dark mode/i }),
    ).toBeInTheDocument();
  });

  it('does not list jobs or applications until the user searches', async () => {
    renderPalette();
    await screen.findByRole('option', { name: /dashboard/i });

    expect(
      screen.queryByRole('option', { name: /frontend developer/i }),
    ).not.toBeInTheDocument();
  });

  it('filters jobs and applications by company and title', async () => {
    const user = userEvent.setup();
    renderPalette();
    const input = await screen.findByRole('combobox');

    await user.type(input, 'vetta');

    // Job 1 and its application both resolve to "Frontend Developer".
    await waitFor(() => {
      expect(
        screen.getAllByRole('option', { name: /frontend developer/i }).length,
      ).toBeGreaterThanOrEqual(2);
    });
  });

  it('navigates to the selected job with the keyboard', async () => {
    const user = userEvent.setup();
    useUIStore.getState().openCommandPalette();
    renderPalette();
    const input = await screen.findByRole('combobox');

    await user.type(input, 'fullstack');
    const options = await screen.findAllByRole('option', {
      name: /fullstack engineer/i,
    });
    // Jobs group renders before applications, so the first match is the job.
    expect(options[0]).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{Enter}');

    await waitFor(() => {
      expect(screen.getByTestId('location-probe')).toHaveTextContent('/jobs/2');
    });
    expect(useUIStore.getState().isCommandPaletteOpen).toBe(false);
  });

  it('navigates to an application detail from a search result', async () => {
    const user = userEvent.setup();
    renderPalette();
    const input = await screen.findByRole('combobox');

    await user.type(input, 'junior');
    const options = await screen.findAllByRole('option', {
      name: /junior frontend/i,
    });
    // The applications group renders after jobs, so the last match is the application.
    const applicationOption = options.at(-1);
    if (applicationOption === undefined) {
      throw new Error('expected an application option');
    }
    await user.click(applicationOption);

    await waitFor(() => {
      expect(screen.getByTestId('location-probe')).toHaveTextContent(
        '/applications/3',
      );
    });
  });

  it('opens the manual job form from the add-job action', async () => {
    const user = userEvent.setup();
    useUIStore.getState().openCommandPalette();
    renderPalette();

    await user.click(await screen.findByRole('option', { name: /add job/i }));

    expect(useUIStore.getState().isManualJobFormOpen).toBe(true);
    expect(useUIStore.getState().isCommandPaletteOpen).toBe(false);
  });

  it('toggles the theme from the theme action', async () => {
    const user = userEvent.setup();
    useUIStore.getState().openCommandPalette();
    const initial = useUIStore.getState().themeMode;
    renderPalette();

    await user.click(
      await screen.findByRole('option', {
        name:
          initial === 'dark' ? /switch to light mode/i : /switch to dark mode/i,
      }),
    );

    expect(useUIStore.getState().themeMode).not.toBe(initial);
    expect(useUIStore.getState().isCommandPaletteOpen).toBe(false);
  });

  it('shows an empty state when nothing matches', async () => {
    const user = userEvent.setup();
    renderPalette();
    const input = await screen.findByRole('combobox');

    await user.type(input, 'zzzz-no-such-thing');

    expect(await screen.findByText(/no results found/i)).toBeInTheDocument();
  });
});
