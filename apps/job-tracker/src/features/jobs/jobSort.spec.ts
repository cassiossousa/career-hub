import { seedJobs } from '../../mocks/seeds/seedJobs';
import type { Job } from '../../services/types/job';
import { JOB_SORTS, type JobSort, sortJobs } from './jobSort';

const CREATED = '2026-01-01T00:00:00Z';
const SAME_TITLE = 'Same';
const TITLE_ZETA = 'Zeta Role';
const TITLE_ALPHA = 'Alpha Role';
const TITLE_MID = 'Mid Role';
const TITLE_BETA = 'Beta Role';
const at = (day: number) => `2026-12-${String(day).padStart(2, '0')}T00:00:00Z`;

interface JobFixture {
  id: number;
  title: string;
  company: string;
  postedAt: string | null;
  createdAt?: string;
}

function job({
  id,
  title,
  company,
  postedAt,
  createdAt = CREATED,
}: JobFixture): Job {
  const seed = seedJobs[0];
  if (!seed) throw new Error('missing seed job at index 0');
  return { ...seed, id, title, company, postedAt, createdAt };
}

const FIXTURES: Job[] = [
  job({ id: 1, title: TITLE_ZETA, company: 'Beta Corp', postedAt: at(20) }),
  job({ id: 2, title: TITLE_ALPHA, company: 'Alpha Corp', postedAt: at(10) }),
  job({
    id: 3,
    title: TITLE_MID,
    company: 'Alpha Corp',
    postedAt: null,
    createdAt: at(15),
  }),
  job({ id: 4, title: TITLE_BETA, company: 'Gamma Corp', postedAt: at(20) }),
];

function titlesOf(jobs: Job[]): string[] {
  return jobs.map((j) => j.title);
}

describe('sortJobs', () => {
  it.each(JOB_SORTS)('returns a new array for sort "%s"', (sort: JobSort) => {
    const sorted = sortJobs(FIXTURES, sort);
    expect(sorted).not.toBe(FIXTURES);
    expect(sorted).toHaveLength(FIXTURES.length);
  });

  it('orders newest first by postedAt, falling back to createdAt', () => {
    expect(titlesOf(sortJobs(FIXTURES, 'newest'))).toEqual([
      TITLE_ZETA,
      TITLE_BETA,
      TITLE_MID,
      TITLE_ALPHA,
    ]);
  });

  it('orders oldest first', () => {
    expect(titlesOf(sortJobs(FIXTURES, 'oldest'))).toEqual([
      TITLE_ALPHA,
      TITLE_MID,
      TITLE_ZETA,
      TITLE_BETA,
    ]);
  });

  it('orders by title A-Z with company and id tiebreaks', () => {
    expect(titlesOf(sortJobs(FIXTURES, 'title'))).toEqual([
      TITLE_ALPHA,
      TITLE_BETA,
      TITLE_MID,
      TITLE_ZETA,
    ]);
  });

  it('orders by company A-Z with title and id tiebreaks', () => {
    const tied = [
      job({ id: 5, title: 'Zulu', company: 'Same Corp', postedAt: at(1) }),
      job({ id: 6, title: 'Able', company: 'Same Corp', postedAt: at(2) }),
    ];
    expect(titlesOf(sortJobs(tied, 'company'))).toEqual(['Able', 'Zulu']);
    const identical = [
      job({ id: 10, title: SAME_TITLE, company: 'Same Corp', postedAt: at(1) }),
      job({ id: 11, title: SAME_TITLE, company: 'Same Corp', postedAt: at(2) }),
    ];
    expect(sortJobs(identical, 'company').map((j) => j.id)).toEqual([10, 11]);
    expect(titlesOf(sortJobs(FIXTURES, 'company'))).toEqual([
      TITLE_ALPHA,
      TITLE_MID,
      TITLE_ZETA,
      TITLE_BETA,
    ]);
  });

  it('breaks title ties by company then id', () => {
    const tied = [
      job({ id: 7, title: SAME_TITLE, company: 'Zeta Corp', postedAt: at(1) }),
      job({ id: 8, title: SAME_TITLE, company: 'Alpha Corp', postedAt: at(2) }),
      job({
        id: 9,
        title: SAME_TITLE,
        company: 'Alpha Corp',
        postedAt: at(20),
      }),
    ];
    expect(sortJobs(tied, 'title').map((j) => j.id)).toEqual([8, 9, 7]);
  });
});
