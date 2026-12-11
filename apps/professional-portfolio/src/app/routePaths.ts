export const routePaths = {
  home: '/',
  workExperience: '/work-experience',
  projects: '/projects',
  projectDetails: '/projects/:slug',
  resume: '/resume',
} as const;

/** Unauthenticated route paths - e2e iterates this list for coverage. */
export const publicRoutePaths = [
  routePaths.home,
  routePaths.workExperience,
  routePaths.projects,
  routePaths.resume,
] as const;
