const CURRENCY_SYMBOLS: Record<string, string> = {
  BRL: 'R$',
  USD: 'US$',
  EUR: 'EUR',
};

/** ``"R$ 12.000"`` / ``"US$ 120,000"`` - mirrors backend salary_norm formatting. */
export function formatSalaryValue(value: number, currency: string): string {
  const code = currency.toUpperCase();
  const symbol = CURRENCY_SYMBOLS[code] ?? code;
  // Brazilian convention groups with dots; others use comma grouping.
  if (code !== 'BRL') {
    return `${symbol} ${value.toLocaleString('en-US')}`;
  }
  const digits = String(value);
  const groups: string[] = [];
  let rest = digits;
  while (rest.length > 0) {
    groups.push(rest.slice(-3));
    rest = rest.slice(0, -3);
  }
  return `${symbol} ${groups.toReversed().join('.')}`;
}
