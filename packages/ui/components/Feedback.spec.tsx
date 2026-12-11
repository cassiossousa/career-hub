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
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByText('Fetching jobs')).toBeVisible();
  });

  it('falls back to ariaLabel when no visible label is given', () => {
    render(<LoadingState ariaLabel="Loading jobs" />);
    expect(screen.getByLabelText('Loading jobs')).toHaveAttribute(
      'aria-label',
      'Loading jobs',
    );
  });

  it('hides the label row when label is an empty string', () => {
    const { container } = render(<LoadingState label="" ariaLabel="Loading" />);
    expect(container.querySelector('.MuiTypography-root')).toBeNull();
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-label',
      'Loading',
    );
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
    expect(screen.getByRole('alert')).toHaveTextContent('stack trace');
    expect(screen.getByText('Jobs')).toBeVisible();
  });

  it('omits subject and does not duplicate detail equal to message', () => {
    const { container, rerender } = render(<ErrorState message="Boom" />);
    expect(
      container.querySelector('.MuiTypography-subtitle2'),
    ).not.toBeInTheDocument();
    expect(screen.getAllByText('Boom')).toHaveLength(1);

    rerender(<ErrorState message="Boom" detail="Boom" />);
    expect(screen.getAllByText('Boom')).toHaveLength(1);
  });
});

describe('SkeletonGrid', () => {
  it('renders a labelled status region with the requested row count', () => {
    const { container } = render(
      <SkeletonGrid variant="row" count={3} ariaLabel="Loading rows" />,
    );
    expect(screen.getByLabelText('Loading rows')).toBeInTheDocument();
    expect(container.querySelectorAll('.MuiSkeleton-root').length).toBe(9);
    expect(container.querySelectorAll('.MuiSkeleton-circular').length).toBe(3);
  });

  it('renders card skeletons by default with no circular placeholders', () => {
    const { container } = render(<SkeletonGrid ariaLabel="Loading cards" />);
    expect(screen.getByLabelText('Loading cards')).toBeInTheDocument();
    expect(container.querySelectorAll('.MuiSkeleton-root').length).toBe(12);
    expect(
      container.querySelector('.MuiSkeleton-circular'),
    ).not.toBeInTheDocument();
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
    expect(screen.getByText('Nothing here')).toBeVisible();
    expect(screen.getByText('Add something')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Add' })).toHaveTextContent(
      'Add',
    );
  });

  it('renders no empty wrappers for absent icon and action', () => {
    const { container, rerender } = render(<EmptyState title="Solo" />);
    expect(container.querySelectorAll('.MuiBox-root')).toHaveLength(1);

    rerender(
      <EmptyState
        title="Solo"
        icon={<span>icon-mark</span>}
        action={<button type="button">Go</button>}
      />,
    );
    expect(screen.getByText('icon-mark')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Go' })).toBeInTheDocument();
  });
});

describe('errorMessage', () => {
  it('unwraps Error and stringifies unknowns', () => {
    expect(errorMessage(new Error('x'))).toBe('x');
    expect(errorMessage('plain')).toBe('plain');
    expect(errorMessage(42)).toBe('42');
  });
});
