import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderHub } from './ApplicationHubFixture';

describe('ApplicationHub mutations', () => {
  it('saves edited notes through the update mutation', async () => {
    const user = userEvent.setup();
    renderHub('2');
    const notes = await screen.findByLabelText('Notes');
    await user.clear(notes);
    await user.type(notes, 'Called the recruiter.');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => {
      expect(screen.getByText('Saved')).toBeInTheDocument();
    });
    expect(screen.getByLabelText('Notes')).toHaveValue('Called the recruiter.');
  });

  it('requires a reason before marking an application as no response', async () => {
    const user = userEvent.setup();
    renderHub('1');
    const statusSelect = await screen.findByRole('combobox');
    await user.click(statusSelect);
    const listbox = await screen.findByRole('listbox');
    await user.click(within(listbox).getByText('No response'));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Next' }));
    expect(
      await screen.findByText('No response', { selector: '.MuiChip-label' }),
    ).toBeInTheDocument();
    expect(statusSelect).toHaveTextContent('No response');
  });

  it('validates, creates, and deletes an offer', async () => {
    const user = userEvent.setup();
    renderHub('9', 'offers');
    await screen.findByText('Negotiating');

    await user.click(screen.getByRole('button', { name: 'Add offer' }));
    await user.type(screen.getByLabelText('Currency'), 'US');
    await user.click(screen.getByRole('button', { name: 'Add offer' }));
    expect(await screen.findByText(/3-letter code/)).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Currency'));
    await user.type(screen.getByLabelText('Currency'), 'usd');
    await user.type(screen.getByLabelText('Salary min'), '90000');
    await user.type(screen.getByLabelText('Salary max'), '120000');
    await user.type(screen.getByLabelText('Equity'), '0.1%');
    await user.click(screen.getByRole('button', { name: 'Add offer' }));

    await waitFor(() => {
      expect(screen.queryByLabelText('Currency')).not.toBeInTheDocument();
    });
    expect(await screen.findByText('USD')).toBeInTheDocument();

    const deletes = screen.getAllByRole('button', { name: 'Delete' });
    await user.click(deletes[deletes.length - 1] as HTMLElement);
    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'Delete' })).toHaveLength(1);
    });
  });

  it('schedules and deletes an interview', async () => {
    const user = userEvent.setup();
    renderHub('2', 'interviews');
    await screen.findByText('No interviews scheduled yet.');

    await user.click(
      screen.getByRole('button', { name: 'Schedule interview' }),
    );
    const submit = screen.getByRole('button', {
      name: 'Schedule interview',
    });
    expect(submit).toHaveAttribute('disabled');

    fireEvent.change(screen.getByLabelText('Date & time'), {
      target: { value: '2030-01-01T10:00' },
    });
    await user.type(screen.getByLabelText('Duration (min)'), '45');
    await user.type(screen.getByLabelText('Round'), 'Technical');
    await user.click(
      screen.getByRole('button', { name: 'Schedule interview' }),
    );

    expect(await screen.findByText(/Technical | 45 min/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => {
      expect(
        screen.getByText('No interviews scheduled yet.'),
      ).toBeInTheDocument();
    });
    expect(screen.queryAllByRole('button', { name: 'Delete' })).toHaveLength(0);
  });
});
