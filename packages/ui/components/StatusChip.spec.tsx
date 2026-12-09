import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import { StatusChip } from './StatusChip';

describe('StatusChip', () => {
  it('renders the label as a small chip', () => {
    render(<StatusChip label="Applied" />);
    const chip = screen.getByText('Applied').closest('.MuiChip-root');
    expect(chip).toBeInTheDocument();
    expect(chip).toHaveClass('MuiChip-sizeSmall');
  });

  it('applies color and outlined variant', () => {
    render(<StatusChip label="Failed" color="error" variant="outlined" />);
    const chip = screen.getByText('Failed').closest('.MuiChip-root');
    expect(chip).toHaveClass('MuiChip-colorError');
    expect(chip).toHaveClass('MuiChip-outlined');
  });
});
