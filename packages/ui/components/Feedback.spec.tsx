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
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveStyle(
      'display: flex; justify-content: center; padding: 24px',
    );
    expect(status.firstElementChild).toHaveStyle('align-items: center');
    expect(screen.getByText('Fetching jobs')).toBeVisible();
  });

  it('falls back to ariaLabel when no visible label is given', () => {
    const { container } = render(<LoadingState ariaLabel="Loading jobs" />);
    expect(container.querySelector('.MuiTypography-root')).toBeNull();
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
    const { container } = render(
      <ErrorState message="Boom" onRetry={onRetry} retryLabel="Try again" />,
    );
    expect(container.querySelector('.MuiTypography-caption')).toBeNull();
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
    const { container } = render(
      <ErrorState
        subject="Jobs"
        message="Boom"
        detail="stack trace"
        retryLabel="Retry"
      />,
    );
    expect(container.querySelector('.MuiTypography-caption')).toHaveStyle(
      'opacity: 0.8; overflow-wrap: anywhere',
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
    expect(screen.queryAllByText('Boom')).toHaveLength(1);
  });
});

describe('SkeletonGrid', () => {
  it('renders a labelled status region with the requested row count', () => {
    const { container } = render(
      <SkeletonGrid variant="row" count={3} ariaLabel="Loading rows" />,
    );
    const status = screen.getByLabelText('Loading rows');
    expect(status).toBeInTheDocument();
    expect(status).toHaveStyle(
      'display: grid; gap: 16px; grid-template-columns: 1fr',
    );
    const circular = container.querySelector('.MuiSkeleton-circular');
    expect(circular?.parentElement).toHaveStyle(
      'align-items: center; padding: 8px',
    );
    expect(circular?.nextElementSibling).toHaveStyle('flex-grow: 1');
    expect(container.querySelectorAll('.MuiSkeleton-root').length).toBe(9);
    expect(container.querySelectorAll('.MuiSkeleton-circular').length).toBe(3);
  });

  it('renders card skeletons by default with no circular placeholders', () => {
    const { container } = render(<SkeletonGrid ariaLabel="Loading cards" />);
    const status = screen.getByLabelText('Loading cards');
    expect(status).toBeInTheDocument();
    expect(status).toHaveStyle('display: grid; gap: 16px');
    // jsdom does not evaluate the responsive @media rules, so the card
    // variant's grid columns are unobservable - assert the row fallback
    // column did not leak into the card variant instead.
    expect(getComputedStyle(status).gridTemplateColumns).not.toBe('1fr');
    expect(
      container.querySelector('.MuiSkeleton-root')?.parentElement,
    ).toHaveStyle('padding: 16px');
    expect(container.querySelectorAll('.MuiSkeleton-root').length).toBe(12);
    expect(
      container.querySelector('.MuiSkeleton-circular'),
    ).not.toBeInTheDocument();
  });
});

describe('EmptyState', () => {
  it('renders title, description and action', () => {
    const { container } = render(
      <EmptyState
        title="Nothing here"
        description="Add something"
        action={<button type="button">Add</button>}
      />,
    );
    expect(container.firstElementChild).toHaveStyle(
      'text-align: center; padding: 32px 16px',
    );
    expect(
      screen.getByRole('button', { name: 'Add' }).parentElement,
    ).toHaveStyle('margin-top: 16px');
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
    expect(screen.getByText('icon-mark').parentElement).toHaveStyle(
      'margin-bottom: 8px; color: rgba(0, 0, 0, 0.6)',
    );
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
