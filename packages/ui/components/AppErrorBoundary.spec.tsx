import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AppErrorBoundary } from './AppErrorBoundary';

function Bomb(): never {
  throw new Error('render blew up');
}

describe('AppErrorBoundary', () => {
  let consoleSpy: jest.SpyInstance;

  beforeEach(() => {
    consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleSpy.mockRestore();
  });

  it('renders children when nothing throws', () => {
    const { container } = render(
      <AppErrorBoundary>
        <p>all good</p>
      </AppErrorBoundary>,
    );
    expect(container).toHaveTextContent('all good');
  });

  it('renders the default fallback with a reload action after a crash', async () => {
    const user = userEvent.setup();

    render(
      <AppErrorBoundary>
        <Bomb />
      </AppErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Something went wrong. Please reload the page.',
    );

    // jsdom does not implement navigation; clicking exercises the handler.
    await user.click(screen.getByRole('button', { name: 'Reload' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Something went wrong. Please reload the page.',
    );
  });

  it('renders a custom fallback when provided', () => {
    const { container } = render(
      <AppErrorBoundary fallback={<p>custom fallback</p>}>
        <Bomb />
      </AppErrorBoundary>,
    );
    expect(container).toHaveTextContent('custom fallback');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
