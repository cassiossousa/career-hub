import type { ActiveFill } from '../../api/activeFill';
import { runSinglePageFill } from '../singlePage';
import type { DriverContext } from '../siteRegistry';

/**
 * Lever apply pages are a single long form (resume upload, profile fields,
 * custom question cards, EEO survey) ending in a JS-handled "Submit
 * application" button. Verify the submit boundary, fill every extractable
 * field once, then report done - never clicks anything.
 */
export function runLeverFill(
  active: ActiveFill,
  ctx: DriverContext,
): Promise<void> {
  return runSinglePageFill(
    active,
    ctx,
    'login required - sign in, then retry the fill',
  );
}
