import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { useToastStore } from '../../store/toastStore';
import { ProvidersWrapper } from '../../test/TestUtils';
import { ToastHost } from './ToastHost';

function renderHost() {
  return render(<ToastHost />, { wrapper: ProvidersWrapper });
}

type PushToastInput = Parameters<
  ReturnType<typeof useToastStore.getState>['push']
>[0];

function pushToast(toast: PushToastInput) {
  act(() => {
    useToastStore.getState().push(toast);
  });
}

beforeEach(() => {
  useToastStore.setState({ toasts: [] });
});

describe('ToastHost', () => {
  it('renders nothing while the queue is empty', () => {
    const { container } = renderHost();

    expect(container).toBeEmptyDOMElement();
  });

  it('renders a pushed toast with its severity and message', () => {
    renderHost();
    pushToast({ severity: 'success', message: 'Application saved' });

    expect(screen.getByText('Application saved')).toBeInTheDocument();
  });

  it('dismisses a toast from its close button', async () => {
    const user = userEvent.setup();
    renderHost();
    pushToast({ severity: 'info', message: 'Dismiss me' });

    await user.click(screen.getByRole('button', { name: 'Close' }));

    expect(screen.queryByText('Dismiss me')).not.toBeInTheDocument();
  });

  it('runs the toast action and dismisses it', async () => {
    const user = userEvent.setup();
    const onClick = jest.fn();
    renderHost();
    pushToast({
      severity: 'success',
      message: 'Moved 2 applications',
      action: { label: 'Undo', onClick },
    });

    await user.click(screen.getByRole('button', { name: 'Undo' }));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Moved 2 applications')).not.toBeInTheDocument();
  });

  it('auto-dismisses after the toast duration', async () => {
    renderHost();
    pushToast({
      severity: 'info',
      message: 'Auto gone',
      durationMs: 30,
    });

    await waitFor(() => {
      expect(screen.queryByText('Auto gone')).not.toBeInTheDocument();
    });
  });

  it('keeps a toast with a non-positive duration until dismissed', async () => {
    const user = userEvent.setup();
    renderHost();
    pushToast({
      severity: 'error',
      message: 'Sticky error',
      durationMs: 0,
    });

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 80));
    });
    expect(screen.getByText('Sticky error')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText('Sticky error')).not.toBeInTheDocument();
  });
});
