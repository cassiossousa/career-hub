import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useUIStore } from '../../store/uiStore';
import { renderWithProviders } from '../../test/TestUtils';
import { OnboardingDialog } from './OnboardingDialog';

describe('OnboardingDialog', () => {
  beforeEach(() => {
    useUIStore.setState({ onboardingCompleted: false });
  });

  it('stays hidden once onboarding is completed', () => {
    useUIStore.setState({ onboardingCompleted: true });
    renderWithProviders(<OnboardingDialog />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('walks the steps and completes on finish', async () => {
    const user = userEvent.setup();
    renderWithProviders(<OnboardingDialog />);

    expect(await screen.findByRole('dialog')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /next/i }));
    await user.click(screen.getByRole('button', { name: /next/i }));
    await user.click(screen.getByRole('button', { name: /get started/i }));

    expect(useUIStore.getState().onboardingCompleted).toBe(true);
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('returns to the previous step via back', async () => {
    const user = userEvent.setup();
    renderWithProviders(<OnboardingDialog />);

    await user.click(await screen.findByRole('button', { name: /next/i }));
    expect(await screen.findByText('Step 2 of 3')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /back/i }));
    expect(await screen.findByText('Step 1 of 3')).toBeInTheDocument();
  });

  it('completes onboarding when skipped', async () => {
    const user = userEvent.setup();
    renderWithProviders(<OnboardingDialog />);

    await user.click(await screen.findByRole('button', { name: /skip/i }));

    expect(useUIStore.getState().onboardingCompleted).toBe(true);
  });
});
