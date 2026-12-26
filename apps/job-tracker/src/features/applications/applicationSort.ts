import type { Application } from '../../services/types/application';

export const APPLICATION_SORTS = [
  'recent',
  'oldest',
  'title',
  'company',
] as const;

export type ApplicationSort = (typeof APPLICATION_SORTS)[number];

type TitleFor = (application: Application) => string;
type CompanyForJob = (jobId: number) => string | null;

function activityTime(application: Application): number {
  return Date.parse(application.statusChangedAt);
}

function compareRecent(a: Application, b: Application): number {
  return activityTime(b) - activityTime(a);
}

function compareTitle(
  titleFor: TitleFor,
): (a: Application, b: Application) => number {
  return (a, b) => titleFor(a).localeCompare(titleFor(b));
}

function compareCompany(
  titleFor: TitleFor,
  companyForJob: CompanyForJob,
): (a: Application, b: Application) => number {
  return (a, b) => {
    const byCompany = (companyForJob(a.jobId) ?? '').localeCompare(
      companyForJob(b.jobId) ?? '',
    );
    return byCompany === 0 ? titleFor(a).localeCompare(titleFor(b)) : byCompany;
  };
}

export function sortApplications(
  applications: readonly Application[],
  sort: ApplicationSort,
  titleFor: TitleFor,
  companyForJob: CompanyForJob,
): Application[] {
  const comparators: Record<
    ApplicationSort,
    (a: Application, b: Application) => number
  > = {
    recent: compareRecent,
    oldest: (a, b) => compareRecent(b, a),
    title: compareTitle(titleFor),
    company: compareCompany(titleFor, companyForJob),
  };
  return applications.toSorted(comparators[sort]);
}
