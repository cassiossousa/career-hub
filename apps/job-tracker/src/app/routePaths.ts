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
  applyRun: (id: string) => `/apply-runs/${id}`,
  settings: '/settings',
  ingestion: '/ingestion',
} as const;
