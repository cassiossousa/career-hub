import type { ActiveFill } from '../api/activeFill';
import type { FillFieldReport } from '../api/types';
import { fillFields } from '../fill/answers';
import { type DomField, extractFields } from '../fill/fields';
import { reportFill } from '../messaging/report';
import type { FillPermit } from './boundary';
import type { DriverContext } from './siteRegistry';

const MAX_SETTLE_TRIES = 10;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Poll for fillable fields before giving up: boards mount application
 * forms asynchronously well after the content script runs (Ashby fetches
 * its form post-document_idle; the Sólides wizard settles per page). */
export async function extractSettledFields(
  settleMs: number,
): Promise<DomField[]> {
  for (let attempt = 0; attempt < MAX_SETTLE_TRIES; attempt += 1) {
    const fields = extractFields();
    if (fields.length > 0) return fields;
    await sleep(settleMs);
  }
  return extractFields();
}

/** Fill every extracted field under a verified permit, then send the
 * page-level aa:report. Shared tail of every board driver's page step. */
export async function fillPageAndReport(
  active: ActiveFill,
  ctx: DriverContext,
  permit: FillPermit,
  fields: DomField[],
  filled: FillFieldReport[],
  missed: FillFieldReport[],
  report: { done: boolean; pageCount: number },
): Promise<void> {
  await fillFields(fields, {
    active,
    grant: { permit, spec: ctx.spec },
    filled,
    missed,
  });
  await reportFill(active, { filled, missed, ...report });
}
