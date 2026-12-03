export type FormatMonthYear = (value: string) => string | null;

const MONTH_YEAR_PATTERN = /^(\d{4})-(\d{2})$/;

export function createMonthYearFormat(locale: string): FormatMonthYear {
  const formatter = new Intl.DateTimeFormat(locale, {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return (value) => {
    const match = MONTH_YEAR_PATTERN.exec(value);
    const parsed = match === null ? null : parseMonthYear(match);
    if (parsed === null) return null;
    return formatter.format(
      new Date(Date.UTC(parsed.year, parsed.month - 1, 1)),
    );
  };
}

function parseMonthYear(
  match: RegExpExecArray,
): { year: number; month: number } | null {
  const [, yearText = '', monthText = ''] = match;
  const year = Number.parseInt(yearText, 10);
  const month = Number.parseInt(monthText, 10);
  if (!Number.isInteger(year) || month < 1 || month > 12) return null;
  return { year, month };
}

interface PeriodFormat {
  formatMonthYear: FormatMonthYear;
  presentLabel: string;
}

export function formatPeriod(
  start: string,
  end: string | null | undefined,
  present: boolean | null | undefined,
  { formatMonthYear, presentLabel }: PeriodFormat,
): string {
  const startLabel = start ? (formatMonthYear(start) ?? start) : '';
  // ``present`` absent means a pre-flag document: ``end: null`` keeps its
  // legacy "ongoing" rendering; an explicit false suppresses the label.
  const endLabel = end
    ? (formatMonthYear(end) ?? end)
    : present === false
      ? ''
      : presentLabel;
  return [startLabel, endLabel].filter(Boolean).join(' - ');
}

export function formatOptionalPeriod(
  start: string | null | undefined,
  end: string | null | undefined,
  formatMonthYear: FormatMonthYear,
): string | undefined {
  const parts = [start, end]
    .filter((value): value is string => Boolean(value))
    .map((value) => formatMonthYear(value) ?? value);
  return parts.length > 0 ? parts.join(' - ') : undefined;
}
