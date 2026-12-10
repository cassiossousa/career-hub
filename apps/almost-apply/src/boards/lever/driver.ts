import { singlePageDriver } from '../singlePage';

// Lever apply pages are a single long form ending in a JS-handled
// "Submit application" button - fill once, never click.
export const runLeverFill = singlePageDriver(
  'login required - sign in, then retry the fill',
);
