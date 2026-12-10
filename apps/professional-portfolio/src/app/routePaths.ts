export const routePaths = {
  home: '/',
  workExperience: '/work-experience',
  projects: '/projects',
  projectDetails: '/projects/:slug',
  resume: '/resume',
} as const;

/** @public - exported for specs/e2e; used internally. */
export const publicRoutePaths = [
  routePaths.home,
  routePaths.workExperience,
  routePaths.projects,
  routePaths.resume,
] as const;
