import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastStack, type ToastStackItem } from './ToastStack';

const closeLabel = 'Close';

function renderStack(toasts: ToastStackItem[], onDismiss = jest.fn()) {
  return {
    onDismiss,
    ...render(
      <ToastStack
        toasts={toasts}
        onDismiss={onDismiss}
        closeLabel={closeLabel}
      />,
    ),
  };
}

describe('ToastStack', () => {
  it('renders nothing while the queue is empty', () => {
    const { container } = renderStack([]);

    expect(container).toBeEmptyDOMElement();
  });

  it('renders each toast with its severity and message', () => {
    renderStack([
      { id: 1, severity: 'success', message: 'Saved' },
      { id: 2, severity: 'error', message: 'Failed' },
    ]);

    expect(screen.getByText('Saved')).toBeInTheDocument();
    expect(screen.getByText('Failed')).toBeInTheDocument();
  });

  it('dismisses a toast from its close button', async () => {
    const user = userEvent.setup();
    const { onDismiss } = renderStack([
      { id: 7, severity: 'info', message: 'Dismiss me' },
    ]);

    await user.click(screen.getByRole('button', { name: closeLabel }));

    expect(onDismiss).toHaveBeenCalledWith(7);
  });

  it('runs the action and dismisses when the action button is clicked', async () => {
    const user = userEvent.setup();
    const onClick = jest.fn();
    const { onDismiss } = renderStack([
      {
        id: 3,
        severity: 'success',
        message: 'Moved',
        action: { label: 'Undo', onClick },
      },
    ]);

    await user.click(screen.getByRole('button', { name: 'Undo' }));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledWith(3);
  });

  it('auto-dismisses after durationMs', () => {
    jest.useFakeTimers();
    try {
      const { onDismiss } = renderStack([
        { id: 9, severity: 'info', message: 'Timed', durationMs: 100 },
      ]);

      jest.advanceTimersByTime(150);

      expect(onDismiss).toHaveBeenCalledWith(9);
    } finally {
      jest.useRealTimers();
    }
  });

  it('keeps the toast when durationMs is zero', () => {
    jest.useFakeTimers();
    try {
      const { onDismiss } = renderStack([
        { id: 4, severity: 'info', message: 'Sticky', durationMs: 0 },
      ]);

      jest.advanceTimersByTime(60_000);

      expect(onDismiss).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('keeps the toast when durationMs is omitted', () => {
    jest.useFakeTimers();
    try {
      const { onDismiss } = renderStack([
        { id: 5, severity: 'info', message: 'No timer' },
      ]);

      jest.advanceTimersByTime(60_000);

      expect(onDismiss).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('cancels the pending auto-dismiss on unmount', () => {
    jest.useFakeTimers();
    try {
      const { onDismiss, unmount } = renderStack([
        { id: 6, severity: 'info', message: 'Unmount me', durationMs: 100 },
      ]);

      unmount();
      jest.advanceTimersByTime(1_000);

      expect(onDismiss).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('pins the stack to the bottom-right corner', () => {
    const { container } = renderStack([
      { id: 1, severity: 'info', message: 'Positioned' },
    ]);

    const stack = container.firstElementChild;
    expect(stack).toHaveStyle({
      position: 'fixed',
      right: '16px',
      bottom: '16px',
      'z-index': '1400',
      display: 'flex',
      'flex-direction': 'column',
      gap: '8px',
      'max-width': '420px',
      width: '100%',
    });
  });
});
