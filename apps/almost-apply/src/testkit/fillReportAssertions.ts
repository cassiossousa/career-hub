/** Shared report assertions for driver specs. */

import type { SentReport } from './specHelpers';

export function filledKeys(sent: SentReport[]): string[] {
  return sent.flatMap((r) => (r.filled ?? []).map((f) => f.key));
}

export function missedKeys(sent: SentReport[]): string[] {
  return sent.flatMap((r) => (r.missed ?? []).map((m) => m.key));
}

export function expectFieldValue(selector: string, value: string): void {
  expect(
    document.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)
      ?.value,
  ).toBe(value);
}

/** Asserts the terminal done report plus expected filled/missed keys. */
export function expectDoneFillReport(
  sent: SentReport[],
  expectedFilled: readonly string[],
  expectedMissed: readonly string[] = [],
): void {
  expect(sent.at(-1)?.done).toBe(true);
  expect(sent.at(-1)?.pageCount).toBe(1);
  const filled = filledKeys(sent);
  for (const key of expectedFilled) {
    expect(filled).toContain(key);
  }
  const missed = missedKeys(sent);
  for (const key of expectedMissed) {
    expect(missed).toContain(key);
  }
}

/** Asserts a single blocked report whose blocker mentions `blockerPart`. */
export function expectBlockedFillReport(
  sent: SentReport[],
  blockerPart: string,
): void {
  expect(sent).toHaveLength(1);
  expect(sent[0]?.done).toBe(false);
  expect(sent[0]?.blocker).toContain(blockerPart);
}
