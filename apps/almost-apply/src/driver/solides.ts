import { reportFill } from '../lib/aaReport';
import type { ActiveFill } from '../lib/api';
import type { DomField } from '../lib/domFields';
import { extractFields } from '../lib/domFields';
import { fillFields } from '../lib/fillAnswers';
import { findNextButton, hasLoginWall } from '../lib/fillEngine';
import type { FillFieldReport } from '../lib/types';

const MAX_PAGES = 15;
const PAGE_SETTLE_MS = 900;
const MAX_SETTLE_TRIES = 10;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForFields(): Promise<DomField[]> {
  for (let attempt = 0; attempt < MAX_SETTLE_TRIES; attempt += 1) {
    const fields = extractFields();
    if (fields.length > 0) return fields;
    await sleep(PAGE_SETTLE_MS);
  }
  return extractFields();
}

/** Drive the Sólides /curriculo wizard; never clicks submit-like buttons. */
export async function runSolidesFill(active: ActiveFill): Promise<void> {
  const filled: FillFieldReport[] = [];
  const missed: FillFieldReport[] = [];
  let pageCount = 0;

  if (hasLoginWall()) {
    await reportFill(active, {
      filled,
      missed,
      done: false,
      blocker: 'login required - sign in to Sólides, then retry the fill',
      pageCount,
    });
    return;
  }

  for (let page = 0; page < MAX_PAGES; page += 1) {
    pageCount = page + 1;
    const fields = await waitForFields();
    if (fields.length === 0) break;

    await fillFields(fields, active, filled, missed);
    await reportFill(active, { filled, missed, done: false, pageCount });

    const next = findNextButton();
    if (!next) break; // last page before submit - stop here by design
    next.click();
    await sleep(PAGE_SETTLE_MS * 2);
  }

  await reportFill(active, { filled, missed, done: true, pageCount });
}
