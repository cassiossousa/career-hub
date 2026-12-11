// @regression-guard: App wires theme persistence, locale provider, error boundary, skip link, and route table.
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import {
  installSiteDataSpecLifecycle,
  mockFetch,
} from '../test/siteDataFixture';
import { App, THEME_STORAGE_KEY } from './App';
import { storageGetItem, storageSetItem } from './storage';

installSiteDataSpecLifecycle();

function renderApp(initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <App />
    </MemoryRouter>,
  );
}

describe('App', () => {
  beforeEach(() => {
    mockFetch();
    storageSetItem(THEME_STORAGE_KEY, '');
  });

  it('renders the home route with skip link and main landmark', async () => {
    renderApp();

    expect(
      await screen.findByRole('heading', { name: 'Fixture Person' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Skip to content' }),
    ).toHaveAttribute('href', '#main-content');
    expect(document.getElementById('main-content')).not.toBeNull();
  });

  it('redirects unknown routes to the home page', async () => {
    renderApp('/no-such-route');

    expect(
      await screen.findByRole('heading', { name: 'Fixture Person' }),
    ).toBeInTheDocument();
    expect(document.getElementById('main-content')).toHaveTextContent(
      'Fixture Person',
    );
  });

  it('renders the work experience route', async () => {
    renderApp('/work-experience');

    expect(
      await screen.findByRole('heading', { name: 'Work Experience' }),
    ).toBeInTheDocument();
    expect(document.getElementById('main-content')).toHaveTextContent(
      'Work Experience',
    );
  });

  it('toggles the theme and persists the choice', async () => {
    const user = userEvent.setup();
    renderApp();

    const toggle = await screen.findByRole('button', {
      name: 'Switch to dark mode',
    });
    await user.click(toggle);

    expect(storageGetItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(
      await screen.findByRole('button', { name: 'Switch to light mode' }),
    ).toBeInTheDocument();
  });

  it('restores a stored dark theme on load', async () => {
    storageSetItem(THEME_STORAGE_KEY, 'dark');
    renderApp();

    const toggle = await screen.findByRole('button', {
      name: 'Switch to light mode',
    });
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
  });

  it('falls back to the system theme for an invalid stored value', async () => {
    storageSetItem(THEME_STORAGE_KEY, 'neon');
    renderApp();

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Switch to dark mode' }),
      ).toHaveAttribute('aria-pressed', 'false');
    });
  });
});
