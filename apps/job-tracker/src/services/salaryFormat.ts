const CURRENCY_SYMBOLS: Record<string, string> = {
  BRL: 'R$',
  USD: 'US$',
  EUR: '\u20AC',
};

function groupThousands(value: number, currency: string): string {
  // Brazilian convention groups with dots; others use comma grouping.
  if (currency !== 'BRL') return value.toLocaleString('en-US');
  const digits = String(value);
  const groups: string[] = [];
  let rest = digits;
  while (rest.length > 0) {
    groups.push(rest.slice(-3));
    rest = rest.slice(0, -3);
  }
  return groups.toReversed().join('.');
}

/** ``"R$ 12.000"`` / ``"US$ 120,000"`` - mirrors backend salary_norm formatting. */
export function formatSalaryValue(value: number, currency: string): string {
  const code = currency.toUpperCase();
  const symbol = CURRENCY_SYMBOLS[code] ?? code;
  return `${symbol} ${groupThousands(value, code)}`;
}

/** ``"R$ 10.000 - R$ 15.000 per month"`` - null when either bound is missing. */
export function formatSalaryRange(
  min: number | null,
  max: number | null,
  currency: string,
  suffix: string,
): string | null {
  if (min === null || max === null) return null;
  const low = `${formatSalaryValue(min, currency)}${suffix}`;
  if (min === max) return low;
  return `${low} \u2013 ${formatSalaryValue(max, currency)}${suffix}`;
}
