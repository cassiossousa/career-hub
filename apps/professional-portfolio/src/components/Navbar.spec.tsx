import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { routePaths } from '../app/routePaths';
import { TranslationProvider } from '../i18n/Provider';
import { Navbar } from './Navbar';

const ARIA_EXPANDED = 'aria-expanded';

function renderNavbar(props?: {
  themeMode?: 'light' | 'dark';
  onToggleTheme?: () => void;
}) {
  return render(
    <MemoryRouter>
      <TranslationProvider>
        <Navbar {...props} />
      </TranslationProvider>
    </MemoryRouter>,
  );
}

describe('Navbar', () => {
  it('shows the home name on small screens and keeps resume navigation in the app', () => {
    renderNavbar();

    const homeLink = screen.getByRole('link', {
      name: 'Cássio dos Santos Sousa',
    });
    const menuButton = screen.getByRole('button', { name: 'Toggle menu' });

    expect(homeLink).toHaveAttribute('href', routePaths.home);
    expect(
      menuButton.compareDocumentPosition(homeLink) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    const resumeLink = screen.getByRole('link', { name: /^Resume/ });
    expect(resumeLink).toHaveAttribute('href', routePaths.resume);
    expect(resumeLink).not.toHaveAttribute('target');
  });

  it('makes the toolbar fill the app bar so nav content is vertically centered', () => {
    const { container } = renderNavbar();

    const appBar = container.querySelector('nav');
    const toolbar = appBar?.querySelector('.MuiToolbar-root');
    if (!appBar || !toolbar) throw new Error('expected nav and toolbar');

    expect(getComputedStyle(toolbar).height).toBe(
      getComputedStyle(appBar).height,
    );
  });

  it('renders the theme toggle only when theme props are provided', () => {
    const first = renderNavbar();
    expect(
      screen.queryByRole('button', { name: 'Switch to dark mode' }),
    ).not.toBeInTheDocument();
    first.unmount();

    renderNavbar({ themeMode: 'light', onToggleTheme: jest.fn() });
    expect(
      screen.getByRole('button', { name: 'Switch to dark mode' }),
    ).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('Navbar theme toggle', () => {
  it('toggles theme mode from the light state', async () => {
    const onToggleTheme = jest.fn();
    const user = userEvent.setup();
    renderNavbar({ themeMode: 'light', onToggleTheme });

    const toggle = screen.getByRole('button', { name: 'Switch to dark mode' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await user.click(toggle);
    expect(onToggleTheme).toHaveBeenCalledTimes(1);
  });

  it('toggles theme mode from the dark state', async () => {
    const onToggleTheme = jest.fn();
    const user = userEvent.setup();
    renderNavbar({ themeMode: 'dark', onToggleTheme });

    const toggle = screen.getByRole('button', {
      name: 'Switch to light mode',
    });
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await user.click(toggle);
    expect(onToggleTheme).toHaveBeenCalledTimes(1);
  });
});

describe('Navbar mobile menu', () => {
  it('opens and closes the mobile menu', async () => {
    const user = userEvent.setup();
    renderNavbar();

    const menuButton = screen.getByRole('button', { name: 'Toggle menu' });
    expect(menuButton).toHaveAttribute(ARIA_EXPANDED, 'false');

    await user.click(menuButton);
    expect(menuButton).toHaveAttribute(ARIA_EXPANDED, 'true');

    const resumeLinks = screen.getAllByRole('link', { name: /^Resume/ });
    const lastResumeLink = resumeLinks.at(-1);
    if (!lastResumeLink) throw new Error('expected a Resume link');
    await user.click(lastResumeLink);
    expect(menuButton.getAttribute(ARIA_EXPANDED)).toBe('false');
  });
});
