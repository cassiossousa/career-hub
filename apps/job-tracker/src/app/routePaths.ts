export const routePaths = {
  dashboard: '/',
  jobs: '/jobs',
  jobDetail: (id: string) => `/jobs/${id}`,
  applications: '/applications',
  applicationDetail: (id: string) => `/applications/${id}`,
  portfolio: '/portfolio',
  skills: '/skills',
  facts: '/facts',
  apply: '/apply',
  applyRun: (id: string) => `/apply/${id}`,
  settings: '/settings',
  ingestion: '/ingestion',
} as const;

/** Unauthenticated route paths - e2e iterates this list for coverage. */
export const publicRoutePaths = [
  routePaths.dashboard,
  routePaths.jobs,
  routePaths.applications,
  routePaths.portfolio,
  routePaths.skills,
  routePaths.facts,
  routePaths.apply,
  routePaths.settings,
  routePaths.ingestion,
] as const;
