import { browser } from 'wxt/browser';
import type { ApplyFillPlan } from './types';

/** @public - exported for specs; read/written via get/set/clearActiveFill. */
export const ACTIVE_FILL_KEY = 'almostApply.activeFill';

export interface ActiveFill {
  runId: number;
  plan: ApplyFillPlan;
  startedAt: string;
}

export async function getActiveFill(): Promise<ActiveFill | null> {
  const stored =
    await browser.storage.session.get<Record<string, ActiveFill>>(
      ACTIVE_FILL_KEY,
    );
  return stored[ACTIVE_FILL_KEY] ?? null;
}

export async function setActiveFill(fill: ActiveFill): Promise<void> {
  await browser.storage.session.set({ [ACTIVE_FILL_KEY]: fill });
}

export async function clearActiveFill(): Promise<void> {
  await browser.storage.session.remove(ACTIVE_FILL_KEY);
}
