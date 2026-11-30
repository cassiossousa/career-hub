import { browser } from 'wxt/browser';
import type { ActiveFill } from '../lib/api';
import {
  type DomField,
  extractFields,
  fillField,
  findNextButton,
  hasLoginWall,
  matchSlot,
} from '../lib/fillEngine';
import type { FillFieldReport, FillReportPayload } from '../lib/types';

const MAX_PAGES = 15;
const PAGE_SETTLE_MS = 900;
const MAX_SETTLE_TRIES = 10;

function resolveValue(field: DomField, active: ActiveFill): string | null {
  const slot = matchSlot(`${field.label} ${field.key}`);
  if (slot) {
    const value = active.plan.slots[slot];
    if (value) return value;
  }
  // Fallback: the run's inspected/generic form fields carry proposed
  // answers keyed by canonical-ish keys; match on normalized label.
  const wanted = field.label.toLowerCase().replace(/[^a-z0-9]+/g, '');
  for (const formField of active.plan.run.formFields) {
    const answer = active.plan.run.proposedAnswers[formField.key];
    if (!answer?.value) continue;
    const candidates = [formField.key, formField.label].map((s) =>
      s.toLowerCase().replace(/[^a-z0-9]+/g, ''),
    );
    if (candidates.includes(wanted)) {
      return answer.value;
    }
  }
  return null;
}

async function report(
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

function fillPageFields(
  fields: DomField[],
  active: ActiveFill,
  filled: FillFieldReport[],
  missed: FillFieldReport[],
): void {
  for (const field of fields) {
    const key = field.key || field.label.slice(0, 120);
    const label = field.label || key;
    const value = resolveValue(field, active);
    if (value === null) {
      missed.push({ key, label, reason: 'no matching answer' });
      continue;
    }
    const outcome = fillField(field, value);
    if (outcome === 'filled') {
      filled.push({ key, label });
    } else {
      missed.push({
        key,
        label,
        reason:
          outcome === 'skipped' ? 'could not match control' : 'fill error',
      });
    }
  }
}

/** Drive the Sólides /curriculo wizard; never clicks submit-like buttons. */
export async function runSolidesFill(active: ActiveFill): Promise<void> {
  const filled: FillFieldReport[] = [];
  const missed: FillFieldReport[] = [];
  let pageCount = 0;

  if (hasLoginWall()) {
    await report(active, {
      filled,
      missed,
      done: false,
      blocker: 'login required — sign in to Sólides, then retry the fill',
      pageCount,
    });
    return;
  }

  for (let page = 0; page < MAX_PAGES; page += 1) {
    pageCount = page + 1;
    const fields = await waitForFields();
    if (fields.length === 0) break;

    fillPageFields(fields, active, filled, missed);
    await report(active, { filled, missed, done: false, pageCount });

    const next = findNextButton();
    if (!next) break; // last page before submit — stop here by design
    next.click();
    await sleep(PAGE_SETTLE_MS * 2);
  }

  await report(active, { filled, missed, done: true, pageCount });
}
