import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import {
  clearActiveFill,
  getActiveFill,
  setActiveFill,
} from '../src/api/activeFill';
import {
  ApiError,
  claimFill,
  getFillPlan,
  listApplyRuns,
  reportFill,
  reviewRun,
} from '../src/api/client';
import { getSettings } from '../src/api/settings';
import type {
  ApplyFillPlan,
  ApplyRunStatus,
  FillReportPayload,
} from '../src/api/types';
import { assertFillAllowed } from '../src/boards/claimGuard';

interface ListRunsMessage {
  type: 'aa:list-runs';
  status?: ApplyRunStatus;
}

interface FillPlanMessage {
  type: 'aa:fill-plan';
  runId: number;
}

interface ClaimMessage {
  type: 'aa:claim';
  runId: number;
}

interface ReportMessage {
  type: 'aa:report';
  runId: number;
  report: FillReportPayload;
}

interface ReviewMessage {
  type: 'aa:review';
  runId: number;
  action: 'fill_with_extension' | 'mark_submitted' | 'reject' | 'retry';
}

interface ActiveFillMessage {
  type: 'aa:get-active-fill' | 'aa:clear-active-fill';
}

type AlmostApplyMessage =
  | ListRunsMessage
  | FillPlanMessage
  | ClaimMessage
  | ReportMessage
  | ReviewMessage
  | ActiveFillMessage;

function isMessage(value: unknown): value is AlmostApplyMessage {
  return typeof value === 'object' && value !== null && 'type' in value;
}

async function dispatch(message: AlmostApplyMessage): Promise<unknown> {
  const settings = await getSettings();
  switch (message.type) {
    case 'aa:list-runs':
      return listApplyRuns(settings, message.status);
    case 'aa:fill-plan':
      return getFillPlan(settings, message.runId);
    case 'aa:claim': {
      // Pre-flight: no defined submit boundary => no claim, no tab.
      const preview = await getFillPlan(settings, message.runId);
      await assertFillAllowed(preview);
      const plan: ApplyFillPlan = await claimFill(settings, message.runId);
      await setActiveFill({
        runId: plan.run.id,
        plan,
        startedAt: new Date().toISOString(),
      });
      await browser.tabs.create({ url: plan.applyUrl });
      return plan;
    }
    case 'aa:report': {
      const run = await reportFill(settings, message.runId, message.report);
      const active = await getActiveFill();
      if (
        active?.runId === message.runId &&
        (message.report.done || message.report.blocker)
      ) {
        await clearActiveFill();
      }
      return run;
    }
    case 'aa:review':
      return reviewRun(settings, message.runId, message.action);
    case 'aa:get-active-fill':
      return getActiveFill();
    case 'aa:clear-active-fill':
      await clearActiveFill();
      return null;
    default:
      throw new ApiError(0, 'unknown message type');
  }
}

export default defineBackground(() => {
  const respond =
    (sendResponse: (response: unknown) => void) =>
    (message: unknown): boolean => {
      if (!isMessage(message)) return false;
      void dispatch(message)
        .then(sendResponse)
        .catch((error: unknown) => {
          sendResponse({
            error: error instanceof Error ? error.message : String(error),
          });
        });
      return true; // async sendResponse
    };

  browser.runtime.onMessage.addListener((message, _sender, sendResponse) =>
    respond(sendResponse)(message),
  );

  // externally_connectable origins (job-tracker SPA) may only trigger a
  // fill claim - the manifest match list is the origin allowlist, and the
  // narrower message set keeps reports/reviews extension-internal.
  browser.runtime.onMessageExternal.addListener(
    (message, _sender, sendResponse) => {
      if (
        !isMessage(message) ||
        (message.type !== 'aa:claim' && message.type !== 'aa:fill-plan')
      ) {
        sendResponse({ error: 'message type not allowed externally' });
        return false;
      }
      return respond(sendResponse)(message);
    },
  );
});
