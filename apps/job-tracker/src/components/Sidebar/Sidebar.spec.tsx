import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SessionContext } from '../../app/auth';
import { env } from '../../app/env';
import { renderWithProviders } from '../../test/TestUtils';
import { Sidebar } from './Sidebar';

function renderSidebar() {
  return renderWithProviders(<Sidebar open onClose={jest.fn()} />);
}

describe('Sidebar user menu', () => {
  it('shows the guest label and opens an account menu', async () => {
    const user = userEvent.setup();
    renderSidebar();

    const trigger = screen.getByRole('button', { name: /guest/i });
    await user.click(trigger);

    expect(
      await screen.findByRole('menuitem', { name: 'Account' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('menuitem', { name: 'Sign out' }),
    ).toBeInTheDocument();
  });

  it('keeps auth actions disabled - no fake sign-in exists yet', async () => {
    const user = userEvent.setup();
    renderSidebar();

    await user.click(screen.getByRole('button', { name: /guest/i }));

    expect(
      await screen.findByRole('menuitem', { name: 'Account' }),
    ).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('closes the menu on Escape', async () => {
    const user = userEvent.setup();
    renderSidebar();

    await user.click(screen.getByRole('button', { name: /guest/i }));
    await screen.findByRole('menuitem', { name: 'Account' });
    await user.keyboard('{Escape}');

    expect(
      screen.queryByRole('menuitem', { name: 'Account' }),
    ).not.toBeInTheDocument();
  });

  it('shows the session display name when a session exists', () => {
    renderWithProviders(
      <SessionContext.Provider value={{ displayName: 'Ada Lovelace' }}>
        <Sidebar open onClose={jest.fn()} />
      </SessionContext.Provider>,
    );

    expect(
      screen.getByRole('button', { name: /ada lovelace/i }),
    ).toBeInTheDocument();
  });

  it('notes demo mode only when the app runs on local demo data', async () => {
    const user = userEvent.setup();
    renderSidebar();

    await user.click(screen.getByRole('button', { name: /guest/i }));
    await screen.findByRole('menuitem', { name: 'Account' });

    const note = screen.queryByText(/demo mode/i);
    expect(note !== null).toBe(env.dataMode === 'demo');
  });
});
