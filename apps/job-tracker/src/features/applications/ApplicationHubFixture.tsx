import { screen } from '@testing-library/react';
import type userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { renderWithProviders } from '../../test/TestUtils';
import { ApplicationHub } from './ApplicationHub';

export type User = ReturnType<typeof userEvent.setup>;

export async function linkExistingContact(user: User) {
  await user.click(
    screen.getByRole('button', { name: 'Link existing contact' }),
  );
  await user.click(screen.getByRole('combobox'));
  await user.click(await screen.findByRole('option', { name: /Rafael Nunes/ }));
  await user.click(screen.getByRole('button', { name: 'Link' }));
}

export async function renderEmptyCoverLetter() {
  renderHub('2', 'coverLetter');
  await screen.findByText('No cover letter yet - write one below.');
}

export async function typeCoverLetterBody(user: User) {
  await user.type(
    screen.getByLabelText('Body'),
    'I am excited to apply for this role.',
  );
}

export function renderHub(
  applicationId: string,
  tab?: string,
): ReturnType<typeof renderWithProviders> {
  const route =
    tab === undefined
      ? routePaths.applicationDetail(applicationId)
      : `${routePaths.applicationDetail(applicationId)}?tab=${tab}`;
  return renderWithProviders(
    <Routes>
      <Route
        path={routePaths.applicationDetail(':id')}
        element={<ApplicationHub />}
      />
    </Routes>,
    { route },
  );
}
