import { routePaths } from '../src/app/routePaths';

/** Unauthenticated route paths - e2e iterates this list for coverage. */
export const publicRoutePaths = [
  routePaths.home,
  routePaths.workExperience,
  routePaths.projects,
  routePaths.resume,
] as const;
