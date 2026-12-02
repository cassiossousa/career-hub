import { render, screen } from '@testing-library/react';
import { ContentUnavailable } from './ContentUnavailable';

describe('ContentUnavailable', () => {
  it('renders the provided message', () => {
    render(<ContentUnavailable message="Content unavailable" />);

    expect(screen.getByText('Content unavailable')).toBeInTheDocument();
  });
});
