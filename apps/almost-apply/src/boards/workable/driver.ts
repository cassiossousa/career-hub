import { singlePageDriver } from '../singlePage';

// Workable /j/{shortcode}/apply/ pages are a single long form ending in
// <button data-ui="apply-button" type="submit"> - fill once, never click.
export const runWorkableFill = singlePageDriver(
  'login required - sign in, then retry the fill',
);
