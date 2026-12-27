import { browser } from 'wxt/browser';
import type { ApplyRunStatus } from '../../api/types';
import { send } from '../../messaging/client';

export const INTERESTING_RUN_STATUSES = new Set<ApplyRunStatus>([
  'queued',
  'awaiting_fill',
  'filling',
  'filled',
  'ready_for_review',
  'needs_human',
]);

export const ACTION_LABELS = {
  claim: 'Start fill',
  requestFill: 'Request fill',
  openApplication: 'Open application',
  markSubmitted: 'Mark submitted',
} as const;

export type RunAction = keyof typeof ACTION_LABELS;

const ACTIONS_BY_STATUS: Partial<Record<ApplyRunStatus, RunAction[]>> = {
  // The backend accepts fill-claim from any fillable status, so queued and
  // needs_human runs can start filling without the review pipeline.
  queued: ['claim', 'openApplication'],
  awaiting_fill: ['claim', 'openApplication'],
  ready_for_review: ['claim', 'requestFill', 'openApplication'],
  needs_human: ['claim', 'openApplication'],
  filled: ['openApplication', 'markSubmitted'],
};

interface RunWork {
  work: (runId: number) => Promise<unknown>;
  close?: boolean;
}

const RUN_ACTIONS: Record<RunAction, RunWork> = {
  claim: {
    work: (runId) => send({ type: 'aa:claim', runId }),
    close: true,
  },
  requestFill: {
    work: (runId) =>
      send({ type: 'aa:review', runId, action: 'fill_with_extension' }),
  },
  openApplication: {
    work: async (runId) => {
      const plan = await send<{ applyUrl: string }>({
        type: 'aa:fill-plan',
        runId,
      });
      await browser.tabs.create({ url: plan.applyUrl });
    },
    close: true,
  },
  markSubmitted: {
    work: (runId) =>
      send({ type: 'aa:review', runId, action: 'mark_submitted' }),
  },
};

export function actionsForStatus(status: ApplyRunStatus): RunAction[] {
  return ACTIONS_BY_STATUS[status] ?? [];
}

export function runActionWork(
  kind: RunAction,
): (runId: number) => Promise<unknown> {
  return RUN_ACTIONS[kind].work;
}

export function closesAfter(kind: RunAction): boolean {
  return RUN_ACTIONS[kind].close ?? false;
}

export function openOptions(): void {
  void browser.runtime.openOptionsPage();
}
