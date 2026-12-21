import { singlePageDriver } from '../singlePage';

// Ashby /{org}/{jobId}/application is a single-page form fetched async
// after document_idle, ending in <button type="submit">Submit
// Application</button> - fill once, never click.
export const runAshbyFill = singlePageDriver(
  'login required - sign in to Ashby, then retry the fill',
);
