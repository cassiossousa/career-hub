import { singlePageDriver } from '../singlePage';

// Greenhouse job-boards apply form is a single page ending in "Apply" /
// "Submit application" - verify the boundary, fill once, never click.
export const runGreenhouseFill = singlePageDriver(
  'login required - sign in to Greenhouse, then retry the fill',
);
