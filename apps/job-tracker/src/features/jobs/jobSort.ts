import type { Job } from '../../services/types/job';

export const JOB_SORTS = ['newest', 'oldest', 'title', 'company'] as const;

export type JobSort = (typeof JOB_SORTS)[number];

function activityTime(job: Job): number {
  return Date.parse(job.postedAt ?? job.createdAt);
}

function compareText(a: string, b: string): number {
  return a.localeCompare(b);
}

function byId(a: Job, b: Job): number {
  return a.id - b.id;
}

function compareByDate(a: Job, b: Job, sign: 1 | -1): number {
  const diff = sign * (activityTime(a) - activityTime(b));
  return diff === 0 ? byId(a, b) : diff;
}

function compareTitle(a: Job, b: Job): number {
  const byTitle = compareText(a.title, b.title);
  if (byTitle !== 0) return byTitle;
  const byCompany = compareText(a.company, b.company);
  return byCompany === 0 ? byId(a, b) : byCompany;
}

function compareCompany(a: Job, b: Job): number {
  const byCompany = compareText(a.company, b.company);
  if (byCompany !== 0) return byCompany;
  const byTitle = compareText(a.title, b.title);
  return byTitle === 0 ? byId(a, b) : byTitle;
}

const COMPARATORS: Record<JobSort, (a: Job, b: Job) => number> = {
  newest: (a, b) => compareByDate(a, b, -1),
  oldest: (a, b) => compareByDate(a, b, 1),
  title: compareTitle,
  company: compareCompany,
};

export function sortJobs(jobs: readonly Job[], sort: JobSort): Job[] {
  return jobs.toSorted(COMPARATORS[sort]);
}
