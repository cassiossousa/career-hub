import type { ActiveFill } from '../../api/activeFill';
import type { FillFieldReport } from '../../api/types';
import { fillFields } from '../../fill/answers';
import type { DomField } from '../../fill/fields';
import { extractFields } from '../../fill/fields';
import { findNextButton, hasLoginWall } from '../../fill/navigation';
import {
  reportFill,
  reportSubmitBoundaryBlocker,
} from '../../messaging/report';
import { authorizePageFill, isBoundaryControl } from '../boundary';
import type { DriverContext } from '../siteRegistry';

const MAX_PAGES = 15;
const PAGE_SETTLE_MS = 900;
const MAX_SETTLE_TRIES = 10;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Outcome of one wizard page: 'blocked' already reported the blocker;
 * 'empty' means no fields (wizard over -> done); 'filled' means continue. */
type PageOutcome = 'filled' | 'empty' | 'blocked';

interface FillPageArgs {
  active: ActiveFill;
  ctx: DriverContext;
  filled: FillFieldReport[];
  missed: FillFieldReport[];
  pageCount: number;
}

/** Fill one wizard page when its submit boundary verifies; returns 'blocked'
 * when the run must stop (blocker already reported), 'empty' when the wizard
 * is over, 'filled' to continue. */
async function fillPage(args: FillPageArgs): Promise<PageOutcome> {
  const { active, ctx, filled, missed, pageCount } = args;
  let fields: DomField[] = [];
  for (let attempt = 0; attempt < MAX_SETTLE_TRIES; attempt += 1) {
    fields = extractFields();
    if (fields.length > 0) break;
    await sleep(PAGE_SETTLE_MS);
  }
  if (fields.length === 0) fields = extractFields();
  if (fields.length === 0) return 'empty';
  // Hard gate: the submit limit must be identifiable before any write.
  const permit = authorizePageFill(ctx.entry, ctx.spec, document);
  if (!permit) {
    await reportSubmitBoundaryBlocker(
      active,
      { filled, missed, pageCount },
      ctx.entry.siteId,
    );
    return 'blocked';
  }
  await fillFields(fields, {
    active,
    grant: { permit, spec: ctx.spec },
    filled,
    missed,
  });
  await reportFill(active, { filled, missed, done: false, pageCount });
  return 'filled';
}

/** Drive the Solides /curriculo wizard; never clicks submit-like buttons. */
export async function runSolidesFill(
  active: ActiveFill,
  ctx: DriverContext,
): Promise<void> {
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
    const outcome = await fillPage({
      active,
      ctx,
      filled,
      missed,
      pageCount,
    });
    if (outcome === 'blocked') return;
    if (outcome === 'empty') break;

    const next = findNextButton(document, (el) =>
      isBoundaryControl(ctx.spec, el),
    );
    if (!next) break; // last page before submit - stop here by design
    next.click();
    await sleep(PAGE_SETTLE_MS * 2);
  }

  await reportFill(active, { filled, missed, done: true, pageCount });
}
