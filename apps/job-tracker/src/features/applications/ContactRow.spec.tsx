// @regression-guard: contact rows render links/primary state, link-existing select attaches via the API, and mutation errors surface.
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useAttachContact } from '../../services/api/contacts';
import type { ApplicationContact, Contact } from '../../services/types/contact';
import { renderWithProviders } from '../../test/TestUtils';
import {
  ContactsMutationError,
  LinkExistingForm,
  LinkedContactRows,
} from './ContactRow';

const CONTACT: Contact = {
  id: 7,
  name: 'Rafael Nunes',
  role: 'Recruiter',
  company: 'Vetta Bank',
  email: 'rafael@example.com',
  phone: '+55 11 99999-0000',
  linkedinUrl: 'https://linkedin.example/rafael',
  notes: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const BARE_CONTACT: Contact = {
  ...CONTACT,
  id: 8,
  name: 'Ana Souza',
  role: null,
  company: null,
  email: null,
  phone: null,
  linkedinUrl: null,
};

const linkedEntry = (
  contact: Contact,
  isPrimary: boolean,
): ApplicationContact => ({
  applicationId: 3,
  contact,
  isPrimary,
});

describe('LinkedContactRows', () => {
  it('renders contact details, links, and the primary chip', () => {
    renderWithProviders(
      <LinkedContactRows
        linked={[linkedEntry(CONTACT, true)]}
        detachPending={false}
        onDetach={jest.fn()}
      />,
    );
    expect(screen.getByText('Rafael Nunes')).toBeInTheDocument();
    expect(screen.getByText('Primary')).toBeInTheDocument();
    expect(screen.getByText('Recruiter | Vetta Bank')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'rafael@example.com' }),
    ).toHaveAttribute('href', 'mailto:rafael@example.com');
    expect(screen.getByText('+55 11 99999-0000')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute(
      'href',
      'https://linkedin.example/rafael',
    );
  });

  it('omits empty meta parts and missing links', () => {
    renderWithProviders(
      <LinkedContactRows
        linked={[linkedEntry(BARE_CONTACT, false)]}
        detachPending={false}
        onDetach={jest.fn()}
      />,
    );
    expect(screen.getByText('Ana Souza')).toBeInTheDocument();
    expect(screen.queryByText('Primary')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'LinkedIn' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /@/ })).not.toBeInTheDocument();
    expect(screen.queryAllByRole('link')).toHaveLength(0);
  });

  it('detaches the contact when the unlink button is clicked', async () => {
    const user = userEvent.setup();
    const onDetach = jest.fn();
    renderWithProviders(
      <LinkedContactRows
        linked={[linkedEntry(CONTACT, false)]}
        detachPending={false}
        onDetach={onDetach}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Unlink' }));
    expect(onDetach).toHaveBeenCalledWith(7);
  });

  it('disables unlink while a detach is pending', () => {
    renderWithProviders(
      <LinkedContactRows
        linked={[linkedEntry(CONTACT, false)]}
        detachPending
        onDetach={jest.fn()}
      />,
    );
    expect(screen.getByRole('button', { name: 'Unlink' })).toHaveAttribute(
      'disabled',
    );
  });
});

function AttachHarness({ onDone }: { onDone: () => void }) {
  const attachMutation = useAttachContact(3);
  return (
    <LinkExistingForm
      contacts={[
        { id: 2, name: 'Rafael Nunes', role: 'Engineering Manager' },
        { id: 3, name: 'Beatriz Lima', role: null },
      ]}
      attachMutation={attachMutation}
      onDone={onDone}
    />
  );
}

describe('LinkExistingForm', () => {
  it('keeps Link disabled until a contact is selected', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AttachHarness onDone={jest.fn()} />);
    const link = screen.getByRole('button', { name: 'Link' });
    expect(link).toHaveAttribute('disabled');
    await user.click(screen.getByRole('combobox'));
    await user.click(
      await screen.findByRole('option', { name: /Beatriz Lima/ }),
    );
    expect(link).not.toHaveAttribute('disabled');
  });

  it('attaches the selected contact and calls onDone', async () => {
    const user = userEvent.setup();
    const onDone = jest.fn();
    renderWithProviders(<AttachHarness onDone={onDone} />);
    await user.click(screen.getByRole('combobox'));
    await user.click(
      await screen.findByRole('option', {
        name: /Rafael Nunes - Engineering Manager/,
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Link' }));
    await waitFor(() => {
      expect(onDone).toHaveBeenCalled();
    });
  }, 30000);

  it('calls onDone from the cancel button', async () => {
    const user = userEvent.setup();
    const onDone = jest.fn();
    renderWithProviders(<AttachHarness onDone={onDone} />);
    await user.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});

describe('ContactsMutationError', () => {
  it('renders nothing when all flags are false', () => {
    const { container } = renderWithProviders(
      <ContactsMutationError
        attachError={false}
        detachError={false}
        createError={false}
      />,
    );
    expect(container).toBeEmptyDOMElement();
    expect(container.innerHTML).toBe('');
  });

  it.each([
    { attachError: true, detachError: false, createError: false },
    { attachError: false, detachError: true, createError: false },
    { attachError: false, detachError: false, createError: true },
  ])('renders an error when any flag is set: %o', (flags) => {
    const { container } = renderWithProviders(
      <ContactsMutationError {...flags} />,
    );
    expect(container.textContent).toBe('An error occurred.');
  });
});
