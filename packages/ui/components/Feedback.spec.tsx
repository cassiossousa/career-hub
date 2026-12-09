import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  EmptyState,
  ErrorState,
  errorMessage,
  LoadingState,
  SkeletonGrid,
} from './Feedback';

describe('LoadingState', () => {
  it('exposes a polite status region named by the visible label', () => {
    render(<LoadingState label="Fetching jobs" ariaLabel="Loading" />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText('Fetching jobs')).toBeInTheDocument();
  });

  it('falls back to ariaLabel when no visible label is given', () => {
    render(<LoadingState ariaLabel="Loading jobs" />);
    expect(screen.getByLabelText('Loading jobs')).toBeInTheDocument();
  });
});

describe('ErrorState', () => {
  it('renders message and invokes retry', async () => {
    const onRetry = jest.fn();
    const user = userEvent.setup();
    render(
      <ErrorState message="Boom" onRetry={onRetry} retryLabel="Try again" />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Boom');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('omits the retry action when onRetry is absent', () => {
    render(<ErrorState message="Boom" retryLabel="Try again" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Boom');
    expect(
      screen.queryByRole('button', { name: 'Try again' }),
    ).not.toBeInTheDocument();
  });

  it('renders subject and detail when provided', () => {
    render(
      <ErrorState
        subject="Jobs"
        message="Boom"
        detail="stack trace"
        retryLabel="Retry"
      />,
    );
    expect(screen.getByText('Jobs')).toBeInTheDocument();
    expect(screen.getByText('stack trace')).toBeInTheDocument();
  });
});

describe('SkeletonGrid', () => {
  it('renders a labelled status region with the requested row count', () => {
    const { container } = render(
      <SkeletonGrid variant="row" count={3} ariaLabel="Loading rows" />,
    );
    expect(screen.getByLabelText('Loading rows')).toBeInTheDocument();
    expect(container.querySelectorAll('.MuiSkeleton-root').length).toBe(9);
  });
});

describe('EmptyState', () => {
  it('renders title, description and action', () => {
    render(
      <EmptyState
        title="Nothing here"
        description="Add something"
        action={<button type="button">Add</button>}
      />,
    );
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
    expect(screen.getByText('Add something')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
  });
});

describe('errorMessage', () => {
  it('unwraps Error and stringifies unknowns', () => {
    expect(errorMessage(new Error('x'))).toBe('x');
    expect(errorMessage('plain')).toBe('plain');
    expect(errorMessage(42)).toBe('42');
  });
});
