import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { routePaths } from '../../app/routePaths';
import { renderWithProviders } from '../../test/TestUtils';

function renderLayout() {
  return renderWithProviders(
    <Layout>
      <div>content</div>
    </Layout>,
  );
}

import { Layout } from './Layout';

const SELECTED_CLASS = 'Mui-selected';

describe('Layout', () => {
  it('renders navigation and language switcher', () => {
    renderLayout();
    expect(screen.getByText('content')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'href',
      routePaths.dashboard,
    );
    expect(
      screen.getByRole('button', { name: /switch to portuguese/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /switch to english/i }),
    ).toBeInTheDocument();
    expect(screen.getByText('Pipeline')).toBeInTheDocument();
    expect(screen.getByText('Content')).toBeInTheDocument();
    expect(screen.getByText('System')).toBeInTheDocument();
    expect(screen.getByText('Guest')).toBeInTheDocument();
  });

  it('navigates when a nav item is clicked', async () => {
    const user = userEvent.setup();
    renderLayout();
    await user.click(screen.getByRole('link', { name: 'Job openings' }));
    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Job openings' })).toHaveClass(
        SELECTED_CLASS,
      );
    });
  });

  it('toggles the mobile drawer via the menu button', async () => {
    const original = window.matchMedia.bind(window);
    window.matchMedia = (query: string) => {
      const list = original(query);
      return {
        matches: query.includes('max-width'),
        media: list.media,
        onchange: list.onchange,
        addEventListener: list.addEventListener.bind(list),
        removeEventListener: list.removeEventListener.bind(list),
        dispatchEvent: list.dispatchEvent.bind(list),
      } as MediaQueryList;
    };
    try {
      const user = userEvent.setup();
      renderLayout();
      expect(
        screen.queryByRole('link', { name: 'Dashboard' }),
      ).not.toBeInTheDocument();
      const menuButton = screen.getByRole('button', {
        name: /open navigation menu/i,
      });
      await user.click(menuButton);
      expect(
        await screen.findByRole('link', { name: 'Dashboard' }),
      ).toBeInTheDocument();
      await user.click(menuButton);
      await waitFor(() => {
        expect(
          screen.queryByRole('link', { name: 'Dashboard' }),
        ).not.toBeInTheDocument();
      });
    } finally {
      window.matchMedia = original;
    }
  }, 30000);

  it('marks the active nav item on nested routes', () => {
    renderWithProviders(
      <Layout>
        <div>content</div>
      </Layout>,
      { route: routePaths.jobDetail('42') },
    );
    const nav = screen.getByRole('navigation', { name: 'Main navigation' });
    expect(within(nav).getByRole('link', { name: 'Job openings' })).toHaveClass(
      SELECTED_CLASS,
    );
    expect(
      within(nav).getByRole('link', { name: 'Dashboard' }),
    ).not.toHaveClass(SELECTED_CLASS);
    expect(
      screen.getByRole('navigation', { name: 'Breadcrumb' }),
    ).toBeInTheDocument();
  });

  it('marks only the dashboard item on the root route', () => {
    renderLayout();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveClass(
      SELECTED_CLASS,
    );
    expect(screen.getByRole('link', { name: 'Job openings' })).not.toHaveClass(
      SELECTED_CLASS,
    );
  });

  it('shows the mac shortcut hint on macOS user agents', () => {
    const original = Object.getOwnPropertyDescriptor(
      window.navigator,
      'userAgent',
    );
    Object.defineProperty(window.navigator, 'userAgent', {
      value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      configurable: true,
    });
    try {
      renderLayout();
      expect(screen.getByText('⌘K')).toBeInTheDocument();
    } finally {
      if (original !== undefined) {
        Object.defineProperty(window.navigator, 'userAgent', original);
      }
    }
  });

  it('switches locale when a flag is clicked', async () => {
    const user = userEvent.setup();
    renderLayout();
    await user.click(
      screen.getByRole('button', { name: /switch to portuguese/i }),
    );
    expect(document.documentElement.lang).toBe('pt-BR');
  });
});
