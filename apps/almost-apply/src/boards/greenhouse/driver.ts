import type { ActiveFill } from '../../api/activeFill';
import { runSinglePageFill } from '../singlePage';
import type { DriverContext } from '../siteRegistry';

/**
 * Greenhouse job-boards apply form is a single page: verify the submit
 * boundary, fill every extractable field once, then report done. Never
 * clicks anything - "Apply"/"Submit application" stay untouched for the
 * human.
 */
export function runGreenhouseFill(
  active: ActiveFill,
  ctx: DriverContext,
): Promise<void> {
  return runSinglePageFill(
    active,
    ctx,
    'login required - sign in to Greenhouse, then retry the fill',
  );
}
