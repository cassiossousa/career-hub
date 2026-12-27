import { browser } from './browserShim';

interface AgentScope {
  aaGetActiveFill?: () => Promise<unknown>;
  aaReport?: (runId: number, report: unknown) => Promise<unknown>;
}

const scope = globalThis as typeof globalThis & AgentScope;

describe('browserShim', () => {
  afterEach(() => {
    delete scope.aaGetActiveFill;
    delete scope.aaReport;
  });

  it('routes aa:get-active-fill to the exposed bridge', async () => {
    const active = { runId: 7, plan: { applyUrl: 'https://x' } };
    scope.aaGetActiveFill = jest.fn().mockResolvedValue(active);

    const result = await browser.runtime.sendMessage({
      type: 'aa:get-active-fill',
    });

    expect(result).toBe(active);
    expect(scope.aaGetActiveFill).toHaveBeenCalledTimes(1);
  });

  it('returns undefined for aa:get-active-fill with no bridge', async () => {
    const result = await browser.runtime.sendMessage({
      type: 'aa:get-active-fill',
    });

    expect(result).toBeUndefined();
  });

  it('routes aa:report with runId and report payload', async () => {
    scope.aaReport = jest.fn().mockResolvedValue(undefined);
    const report = { filled: [], missed: [], done: true, pageCount: 2 };

    await browser.runtime.sendMessage({
      type: 'aa:report',
      runId: 42,
      report,
    });

    expect(scope.aaReport).toHaveBeenCalledWith(42, report);
  });

  it('returns undefined for unknown message types', async () => {
    const result = await browser.runtime.sendMessage({ type: 'aa:claim' });

    expect(result).toBeUndefined();
  });

  it('storage reads are always empty and writes succeed', async () => {
    // Callers pass wxt/browser arguments; the shim ignores them at runtime.
    await expect(browser.storage.local.get()).resolves.toEqual({});
    await expect(browser.storage.session.set()).resolves.toBeUndefined();
  });
});
