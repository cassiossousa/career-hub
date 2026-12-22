import {
  formatJobSalary,
  hasExplicitSalaryRange,
  isJobStale,
  JOB_STALE_AFTER_DAYS,
  matchGapsFor,
  matchScoreColor,
} from './jobMeta';
import type { Job } from './types/job';
import type { MatchResult } from './types/match';

function makeJob(overrides: Partial<Job> = {}): Job {
  return {
    id: 1,
    source: 'manual',
    externalId: null,
    url: 'https://example.com/job',
    title: 'Dev',
    company: 'Acme',
    location: 'Remote',
    area: 'frontend',
    level: 'mid',
    contractType: null,
    description: 'desc',
    remote: true,
    salaryMin: null,
    salaryMax: null,
    currency: 'BRL',
    salaryPeriod: 'unknown',
    postedAt: null,
    lastSeenAt: null,
    closedAt: null,
    tags: [],
    requirements: [],
    filterResult: 'unevaluated',
    createdAt: '2024-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('isJobStale', () => {
  it('returns false without lastSeenAt', () => {
    expect(isJobStale(makeJob())).toBe(false);
  });

  it('returns false for recently seen jobs', () => {
    const recent = new Date(Date.now() - 86400000).toISOString();
    expect(isJobStale(makeJob({ lastSeenAt: recent }))).toBe(false);
  });

  it('returns true for jobs unseen beyond the stale threshold', () => {
    const old = new Date(
      Date.now() - (JOB_STALE_AFTER_DAYS + 1) * 86400000,
    ).toISOString();
    expect(isJobStale(makeJob({ lastSeenAt: old }))).toBe(true);
  });

  it('is not stale at exactly the threshold', async () => {
    // renderedAtMs is captured at module load, so pin Date.now() before a
    // fresh import for an exact-boundary age.
    jest.useFakeTimers().setSystemTime(new Date('2025-01-01T00:00:00Z'));
    try {
      jest.resetModules();
      const { isJobStale: freshIsJobStale } = await import('./jobMeta');
      const boundary = new Date(
        Date.now() - JOB_STALE_AFTER_DAYS * 86400000,
      ).toISOString();
      expect(freshIsJobStale(makeJob({ lastSeenAt: boundary }))).toBe(false);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('formatJobSalary', () => {
  it('returns null when no salary is set', () => {
    expect(formatJobSalary(makeJob())).toBeNull();
  });

  it('formats a min-max range', () => {
    const result = formatJobSalary(
      makeJob({ salaryMin: 1000, salaryMax: 2000, currency: 'USD' }),
    );
    expect(result).toContain('USD');
    expect(result).toContain('-');
  });

  it('formats a single bound', () => {
    expect(
      formatJobSalary(makeJob({ salaryMin: 5000, currency: 'BRL' })),
    ).toMatch(/BRL 5[.,]000/);
    expect(
      formatJobSalary(makeJob({ salaryMax: 9000, currency: 'BRL' })),
    ).toMatch(/BRL 9[.,]000/);
  });

  it('collapses equal bounds to a single value', () => {
    const equalBounds = formatJobSalary(
      makeJob({ salaryMin: 5000, salaryMax: 5000, currency: 'USD' }),
    );
    const singleBound = formatJobSalary(
      makeJob({ salaryMin: 5000, currency: 'USD' }),
    );

    expect(equalBounds).toBe(singleBound);
    expect(equalBounds).not.toContain('-');
  });
});

describe('matchScoreColor', () => {
  it.each([
    [90, 'success'],
    [80, 'success'],
    [79, 'warning'],
    [50, 'warning'],
    [49, 'error'],
    [0, 'error'],
  ])('maps score %i to %s', (score, expected) => {
    expect(matchScoreColor(score)).toBe(expected);
  });
});

function makeResult(overrides: Partial<MatchResult> = {}): MatchResult {
  return {
    score: 60,
    algorithm: 'hybrid',
    baseline: { kind: 'portfolio', locale: 'en', applicationId: null },
    components: {},
    matchedTerms: [],
    missingTerms: [],
    requirements: [],
    ...overrides,
  };
}

describe('matchGapsFor', () => {
  it('dedupes missing terms and counts unmet requirements', () => {
    const gaps = matchGapsFor(
      makeResult({
        missingTerms: ['kubernetes', 'AWS', 'kubernetes'],
        requirements: [
          { text: 'Python', weight: 5, matched: true, score: 90 },
          { text: 'Kubernetes', weight: 5, matched: false, score: 0 },
          { text: 'Terraform', weight: 3, matched: false, score: 10 },
        ],
      }),
    );
    expect(gaps.missingTerms).toEqual(['kubernetes', 'AWS']);
    expect(gaps.unmetCount).toBe(2);
  });

  it('returns empty gaps for a fully covered match', () => {
    const gaps = matchGapsFor(
      makeResult({
        missingTerms: [],
        requirements: [{ text: 'Python', weight: 5, matched: true, score: 90 }],
      }),
    );
    expect(gaps.missingTerms).toEqual([]);
    expect(gaps.unmetCount).toBe(0);
  });
});

describe('hasExplicitSalaryRange', () => {
  it('returns true only when both bounds differ', () => {
    expect(
      hasExplicitSalaryRange(makeJob({ salaryMin: 1000, salaryMax: 2000 })),
    ).toBe(true);
    expect(
      hasExplicitSalaryRange(makeJob({ salaryMin: 1000, salaryMax: 1000 })),
    ).toBe(false);
    expect(hasExplicitSalaryRange(makeJob({ salaryMin: 1000 }))).toBe(false);
    expect(hasExplicitSalaryRange(makeJob({ salaryMax: 2000 }))).toBe(false);
    expect(hasExplicitSalaryRange(makeJob())).toBe(false);
  });
});
