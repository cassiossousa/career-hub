import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw/http';
import { server } from '../../mocks/server';
import {
  linkExistingContact,
  renderEmptyCoverLetter,
  renderHub,
  typeCoverLetterBody,
} from './ApplicationHubFixture';

describe('ApplicationHub contacts, cover letter, and errors', () => {
  it('creates and links contacts on the contacts tab', async () => {
    const user = userEvent.setup();
    renderHub('3', 'contacts');
    await screen.findByText('No contacts linked to this application yet.');

    await user.click(screen.getByRole('button', { name: 'New contact' }));
    await user.click(screen.getByRole('button', { name: 'Save contact' }));
    expect(
      await screen.findByText('Contact name is required.'),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText('Name'), 'New Person');
    await user.type(screen.getByLabelText('Role'), 'Recruiter');
    await user.click(screen.getByRole('button', { name: 'Save contact' }));

    expect(await screen.findByText('New Person')).toBeInTheDocument();
    expect(screen.getByText('Primary')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Unlink' }));
    await waitFor(() => {
      expect(screen.queryByText('New Person')).not.toBeInTheDocument();
    });

    await linkExistingContact(user);
    expect(await screen.findByText('Rafael Nunes')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Unlink' })).toHaveLength(1);
  });

  it('shows an error state with retry when the application fails to load', async () => {
    server.use(
      http.get('/api/applications/1', () =>
        HttpResponse.json(
          { error: { code: 'UPSTREAM', message: 'Server exploded' } },
          { status: 500 },
        ),
      ),
    );
    renderHub('1');
    expect(
      (await screen.findAllByText('Server exploded')).length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('surfaces an error when linking a contact fails', async () => {
    server.use(
      http.post('/api/applications/:id/contacts/:contactId', () =>
        HttpResponse.json(
          { error: { code: 'UPSTREAM', message: 'Link failed' } },
          { status: 500 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderHub('3', 'contacts');
    await screen.findByText('No contacts linked to this application yet.');

    await linkExistingContact(user);

    expect(
      (await screen.findAllByText('An error occurred.')).length,
    ).toBeGreaterThan(0);
  });

  it('surfaces an error when saving a cover letter fails', async () => {
    server.use(
      http.put('/api/applications/2/cover-letter', () =>
        HttpResponse.json(
          { error: { code: 'UPSTREAM', message: 'Save failed' } },
          { status: 500 },
        ),
      ),
    );
    const user = userEvent.setup();
    await renderEmptyCoverLetter();

    await typeCoverLetterBody(user);
    await user.click(screen.getByRole('button', { name: 'Save cover letter' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An error occurred.',
    );
  });

  it('validates, saves, and deletes a cover letter', async () => {
    const user = userEvent.setup();
    await renderEmptyCoverLetter();

    await user.click(screen.getByRole('button', { name: 'Save cover letter' }));
    expect(
      await screen.findByText('Cover letter body cannot be empty.'),
    ).toBeInTheDocument();

    await typeCoverLetterBody(user);
    await user.click(screen.getByRole('button', { name: 'Save cover letter' }));
    expect(await screen.findByText('Saved')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => {
      expect(
        screen.getByText('No cover letter yet - write one below.'),
      ).toBeInTheDocument();
    });
    expect(screen.getByLabelText('Body')).toHaveValue('');
  });
});
