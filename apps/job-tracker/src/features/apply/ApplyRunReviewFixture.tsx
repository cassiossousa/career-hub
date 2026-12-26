import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { renderWithProviders } from '../../test/TestUtils';
import { ApplyRunReview } from './ApplyRunReview';

export function renderReview(
  route: string,
): ReturnType<typeof renderWithProviders> {
  return renderWithProviders(
    <Routes>
      <Route path={routePaths.applyRun(':id')} element={<ApplyRunReview />} />
    </Routes>,
    { route },
  );
}

export type User = ReturnType<typeof userEvent.setup>;
export const DEMO_EMAIL = 'ada@example.com';

/** Renders run 1 (ready_for_review) and waits for its answers to load. */
export async function renderReadyRun(): Promise<User> {
  const user = userEvent.setup();
  renderReview(routePaths.applyRun('1'));
  await screen.findByDisplayValue(DEMO_EMAIL);
  return user;
}

export async function markSubmitted(user: User): Promise<void> {
  await user.click(screen.getByRole('button', { name: /mark as submitted/i }));
  await waitFor(() => {
    expect(screen.getByText('Submitted')).toBeInTheDocument();
  });
}

export async function replaceEmail(user: User, value: string): Promise<void> {
  const emailInput = await screen.findByDisplayValue(DEMO_EMAIL);
  await user.clear(emailInput);
  await user.type(emailInput, value);
}

export async function expectMotivationRegenerated(): Promise<void> {
  await waitFor(() => {
    expect(
      screen.queryByDisplayValue(/Waymark's focus/),
    ).not.toBeInTheDocument();
  });
  expect(
    await screen.findByDisplayValue(
      /excited about this opportunity|aligns closely|strong fit/i,
    ),
  ).toBeInTheDocument();
}

export const writeText = jest.fn().mockResolvedValue(undefined);

// userEvent.setup() swaps navigator.clipboard for its own stub - re-mock
// after setup so assertions see our spy.
export function mockClipboard(): void {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
  writeText.mockClear();
}
