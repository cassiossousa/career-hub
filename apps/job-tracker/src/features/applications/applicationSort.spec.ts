import type { Application } from '../../services/types/application';
import { sortApplications } from './applicationSort';

function app(id: number, overrides: Partial<Application> = {}): Application {
  return {
    id,
    jobId: id,
    portfolioId: 1,
    status: 'applied',
    notes: null,
    appliedAt: '2025-01-10',
    followUpAt: null,
    tags: [],
    statusChangedAt: '2025-01-10T10:00:00.000Z',
    createdAt: '2025-01-09T10:00:00.000Z',
    ...overrides,
  };
}

const TITLES: Record<number, string> = {
  1: 'Zeta Engineer',
  2: 'Alpha Engineer',
  3: 'Mid Engineer',
};
const COMPANIES: Record<number, string | null> = {
  1: 'Zeta Corp',
  2: 'Alpha Corp',
  3: null,
};

const titleFor = (a: Application) => TITLES[a.jobId] ?? '';
const companyForJob = (jobId: number) => COMPANIES[jobId] ?? null;

const APPS = [
  app(1, { statusChangedAt: '2025-01-10T10:00:00.000Z' }),
  app(2, { statusChangedAt: '2025-01-12T10:00:00.000Z' }),
  app(3, { statusChangedAt: '2025-01-11T10:00:00.000Z' }),
];

function ids(sorted: Application[]): number[] {
  return sorted.map((a) => a.id);
}

describe('sortApplications', () => {
  it('sorts by most recent status change first by default order', () => {
    expect(
      ids(sortApplications(APPS, 'recent', titleFor, companyForJob)),
    ).toEqual([2, 3, 1]);
  });

  it('sorts oldest activity first', () => {
    expect(
      ids(sortApplications(APPS, 'oldest', titleFor, companyForJob)),
    ).toEqual([1, 3, 2]);
  });

  it('sorts by job title alphabetically', () => {
    expect(
      ids(sortApplications(APPS, 'title', titleFor, companyForJob)),
    ).toEqual([2, 3, 1]);
  });

  it('sorts by company, falling back to empty string and title tiebreak', () => {
    const tied = [
      app(4, { jobId: 4, statusChangedAt: '2025-01-10T00:00:00.000Z' }),
      app(5, { jobId: 5, statusChangedAt: '2025-01-10T00:00:00.000Z' }),
      app(6, { jobId: 6, statusChangedAt: '2025-01-10T00:00:00.000Z' }),
      app(7, { jobId: 7, statusChangedAt: '2025-01-10T00:00:00.000Z' }),
    ];
    const companies: Record<number, string | null> = {
      4: 'Beta',
      5: 'Alpha',
      6: null,
      7: 'Alpha',
    };
    const titles: Record<number, string> = {
      4: 'Same',
      5: 'Same',
      6: 'Null Co',
      7: 'Aardvark',
    };
    expect(
      ids(
        sortApplications(
          tied,
          'company',
          (a) => titles[a.jobId] ?? '',
          (jobId) => companies[jobId] ?? null,
        ),
      ),
    ).toEqual([6, 7, 5, 4]);
  });
});
