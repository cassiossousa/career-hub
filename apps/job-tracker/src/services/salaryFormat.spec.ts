// @regression-guard: formatSalaryValue groups BRL with dots, other currencies with commas, and falls back to the currency code.
import { formatSalaryValue } from './salaryFormat';

describe('formatSalaryValue', () => {
  it('formats BRL with dot grouping and R$ symbol', () => {
    expect(formatSalaryValue(12000, 'BRL')).toBe('R$ 12.000');
    expect(formatSalaryValue(1234567, 'brl')).toBe('R$ 1.234.567');
  });

  it('formats USD with comma grouping and US$ symbol', () => {
    expect(formatSalaryValue(120000, 'USD')).toBe('US$ 120,000');
    expect(formatSalaryValue(1234567, 'usd')).toBe('US$ 1,234,567');
  });

  it('formats EUR without a currency symbol prefix', () => {
    expect(formatSalaryValue(85000, 'EUR')).toBe('EUR 85,000');
  });

  it('falls back to the uppercased code for unknown currencies', () => {
    expect(formatSalaryValue(5000, 'gbp')).toBe('GBP 5,000');
    expect(formatSalaryValue(5000, 'XXX')).toBe('XXX 5,000');
  });

  it('handles small and zero values', () => {
    expect(formatSalaryValue(0, 'BRL')).toBe('R$ 0');
    expect(formatSalaryValue(999, 'BRL')).toBe('R$ 999');
    expect(formatSalaryValue(1000, 'USD')).toBe('US$ 1,000');
  });
});
