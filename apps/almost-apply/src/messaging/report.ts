import { browser } from 'wxt/browser';
import type { ActiveFill } from '../api/activeFill';
import type { FillFieldReport, FillReportPayload } from '../api/types';

/** Send a fill progress/completion report to the background script. */
export async function reportFill(
  active: ActiveFill,
  payload: Omit<FillReportPayload, 'pageCount' | 'currentUrl'> &
    Partial<FillReportPayload>,
): Promise<void> {
  await browser.runtime.sendMessage({
    type: 'aa:report',
    runId: active.runId,
    report: {
      pageCount: payload.pageCount ?? 0,
      currentUrl: payload.currentUrl ?? window.location.href,
      filled: payload.filled,
      missed: payload.missed,
      done: payload.done,
      ...(payload.blocker ? { blocker: payload.blocker } : {}),
    },
  });
}

/** Report the hard-block outcome when no submit boundary verifies. */
export async function reportSubmitBoundaryBlocker(
  active: ActiveFill,
  report: {
    filled: FillFieldReport[];
    missed: FillFieldReport[];
    pageCount: number;
  },
  siteId: string,
): Promise<void> {
  await reportFill(active, {
    filled: report.filled,
    missed: report.missed,
    done: false,
    blocker: `submit boundary not found on ${siteId} - refusing to fill`,
    pageCount: report.pageCount,
  });
}
