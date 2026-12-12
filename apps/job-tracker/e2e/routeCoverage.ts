import { routePaths } from '../src/app/routePaths';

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
