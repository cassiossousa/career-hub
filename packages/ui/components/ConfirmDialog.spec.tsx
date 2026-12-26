import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConfirmDialog } from './ConfirmDialog';

const baseProps = {
  open: true,
  title: 'Discard changes?',
  body: 'Your edits will be lost.',
  confirmLabel: 'Discard',
  cancelLabel: 'Keep editing',
};

describe('ConfirmDialog', () => {
  it('renders title, body, and both actions', () => {
    render(
      <ConfirmDialog
        {...baseProps}
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(screen.getByText('Discard changes?')).toBeInTheDocument();
    expect(screen.getByText('Your edits will be lost.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Discard' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Keep editing' }),
    ).toBeInTheDocument();
  });

  it('calls onConfirm and onCancel from the action buttons', async () => {
    const user = userEvent.setup();
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    render(
      <ConfirmDialog
        {...baseProps}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Discard' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('marks the confirm button as error-colored when danger', () => {
    render(
      <ConfirmDialog
        {...baseProps}
        danger
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: 'Discard' })).toHaveClass(
      'MuiButton-colorError',
    );
  });

  it('renders nothing visible when closed', () => {
    render(
      <ConfirmDialog
        {...baseProps}
        open={false}
        onConfirm={jest.fn()}
        onCancel={jest.fn()}
      />,
    );

    expect(screen.queryByText('Discard changes?')).not.toBeInTheDocument();
  });
});
