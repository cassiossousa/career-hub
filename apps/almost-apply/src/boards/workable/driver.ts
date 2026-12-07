import type { ActiveFill } from '../../api/activeFill';
import { runSinglePageFill } from '../singlePage';
import type { DriverContext } from '../siteRegistry';

/**
 * Workable apply pages (/j/{shortcode}/apply/) are a single long form
 * (form[data-ui="application-form"]: personal info, profile, details,
 * EEO/consent blocks) ending in <button data-ui="apply-button"
 * type="submit">. Verify the submit boundary, fill every extractable
 * field once, then report done - never clicks anything.
 */
export function runWorkableFill(
  active: ActiveFill,
  ctx: DriverContext,
): Promise<void> {
  return runSinglePageFill(
    active,
    ctx,
    'login required - sign in, then retry the fill',
  );
}
