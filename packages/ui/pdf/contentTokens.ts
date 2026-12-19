// `{{dev_years}}` resolves to full years of dev experience so stored
// portfolio/resume text never hardcodes a stale number. Keep DEV_SINCE in
// sync with career-hub-api `domain/content_tokens.py`.
export const DEV_YEARS_TOKEN = '{{dev_years}}';

const DEV_SINCE_YEAR = 2015;
const DEV_SINCE_MONTH = 12;
const DEV_SINCE_DAY = 15;

export function yearsOfExperience(now: Date = new Date()): number {
  const month = now.getUTCMonth() + 1;
  const beforeAnniversary =
    month < DEV_SINCE_MONTH ||
    (month === DEV_SINCE_MONTH && now.getUTCDate() < DEV_SINCE_DAY);
  const years =
    now.getUTCFullYear() - DEV_SINCE_YEAR - (beforeAnniversary ? 1 : 0);
  return Math.max(0, years);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function resolveNode(value: unknown, years: number): unknown {
  if (typeof value === 'string') {
    return value.replaceAll(DEV_YEARS_TOKEN, String(years));
  }
  if (Array.isArray(value)) {
    return value.map((item) => resolveNode(item, years));
  }
  if (isPlainRecord(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        resolveNode(item, years),
      ]),
    );
  }
  return value;
}

/** Deep-resolve `{{dev_years}}` in every string of a JSON-shaped document. */
export function resolveContentTokens<T>(value: T, now: Date = new Date()): T {
  return resolveNode(value, yearsOfExperience(now)) as T;
}
