import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, waitForQuerySuccess } from '../../test/TestUtils';
import { SalaryBenchmarkCard } from './SalaryBenchmarkCard';

describe('SalaryBenchmarkCard', () => {
  it('renders the benchmark with suggested range and sources', async () => {
    renderWithProviders(<SalaryBenchmarkCard jobId={1} />);
    await waitForQuerySuccess(
      () => screen.queryByText('Salary Expectation Benchmark') !== null,
    );
    expect(screen.getByText('Suggested ask')).toBeInTheDocument();
    expect(screen.getByText(/Recommended ask/)).toBeInTheDocument();
    expect(screen.getByText('Sources')).toBeInTheDocument();
    expect(
      screen.getByText('Suggested ask').closest('.MuiCard-root'),
    ).toHaveTextContent(/R\$/);
  });

  it('copies the suggested midpoint to the clipboard', async () => {
    const user = userEvent.setup();
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    renderWithProviders(<SalaryBenchmarkCard jobId={1} />);
    await waitForQuerySuccess(
      () => screen.queryByText('Copy suggested value') !== null,
    );
    await user.click(screen.getByText('Copy suggested value'));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('R$'));
  });
});
