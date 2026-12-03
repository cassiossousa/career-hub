import { reportFill } from '../lib/aaReport';
import type { ActiveFill } from '../lib/api';
import { extractFields } from '../lib/domFields';
import { fillFields } from '../lib/fillAnswers';
import { hasLoginWall } from '../lib/fillEngine';
import type { FillFieldReport } from '../lib/types';

const SETTLE_MS = 900;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Greenhouse job-boards apply form is a single page: fill every extractable
 * field once, then report done. Never clicks anything - "Apply"/"Submit
 * application" stay untouched for the human.
 */
export async function runGreenhouseFill(active: ActiveFill): Promise<void> {
  const filled: FillFieldReport[] = [];
  const missed: FillFieldReport[] = [];

  if (hasLoginWall()) {
    await reportFill(active, {
      filled,
      missed,
      done: false,
      blocker: 'login required - sign in to Greenhouse, then retry the fill',
      pageCount: 0,
    });
    return;
  }

  // The form renders below the fold; give late-mounted fields a moment.
  await sleep(SETTLE_MS);
  const fields = extractFields();
  await fillFields(fields, active, filled, missed);

  await reportFill(active, { filled, missed, done: true, pageCount: 1 });
}
