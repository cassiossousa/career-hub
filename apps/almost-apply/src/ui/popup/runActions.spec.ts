// jest.mock must live in each spec file (hoisted per-module).
jest.mock('wxt/browser', () => ({
  browser: {
    runtime: {
      sendMessage: jest.fn(),
      openOptionsPage: jest.fn(),
    },
    tabs: {
      create: jest.fn(),
    },
  },
}));

import { browser } from 'wxt/browser';
import type { ApplyRunStatus } from '../../api/types';
import { send } from '../../messaging/client';
import {
  actionsForStatus,
  closesAfter,
  INTERESTING_RUN_STATUSES,
  openOptions,
  runActionWork,
} from './runActions';

const sendMessage = browser.runtime.sendMessage as jest.Mock;
const tabsCreate = browser.tabs.create as jest.Mock;
const openOptionsPage = browser.runtime.openOptionsPage as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
});

describe('actionsForStatus', () => {
  it('maps pipeline statuses to their available actions', () => {
    expect(actionsForStatus('awaiting_fill')).toEqual([
      'claim',
      'openApplication',
    ]);
    expect(actionsForStatus('ready_for_review')).toEqual(['requestFill']);
    expect(actionsForStatus('filled')).toEqual([
      'openApplication',
      'markSubmitted',
    ]);
  });

  it('returns no actions for non-actionable statuses', () => {
    expect(actionsForStatus('submitted')).toEqual([]);
    expect(actionsForStatus('failed')).toEqual([]);
  });
});

describe('closesAfter', () => {
  it('closes the popup only for claim and openApplication', () => {
    expect(closesAfter('claim')).toBe(true);
    expect(closesAfter('openApplication')).toBe(true);
    expect(closesAfter('requestFill')).toBe(false);
    expect(closesAfter('markSubmitted')).toBe(false);
  });
});

describe('INTERESTING_RUN_STATUSES', () => {
  it('covers the fill pipeline states only', () => {
    for (const status of [
      'awaiting_fill',
      'filling',
      'filled',
      'ready_for_review',
    ] as ApplyRunStatus[]) {
      expect(INTERESTING_RUN_STATUSES.has(status)).toBe(true);
    }
    expect(INTERESTING_RUN_STATUSES.has('submitted')).toBe(false);
  });
});

describe('send', () => {
  it('returns the message result on success', async () => {
    sendMessage.mockResolvedValue({ runs: [] });
    await expect(send({ type: 'aa:list-runs' })).resolves.toEqual({
      runs: [],
    });
    expect(sendMessage).toHaveBeenCalledWith({ type: 'aa:list-runs' });
  });

  it('throws the error payload when the background reports one', async () => {
    sendMessage.mockResolvedValue({ error: 'nope' });
    await expect(send({ type: 'x' })).rejects.toThrow('nope');
  });
});

describe('runActionWork', () => {
  it('claim sends aa:claim and closes the popup', async () => {
    sendMessage.mockResolvedValue({ ok: true });
    await runActionWork('claim')(42);
    expect(sendMessage).toHaveBeenCalledWith({ type: 'aa:claim', runId: 42 });
    expect(closesAfter('claim')).toBe(true);
  });

  it('requestFill sends the fill_with_extension review action', async () => {
    sendMessage.mockResolvedValue({ ok: true });
    await runActionWork('requestFill')(7);
    expect(sendMessage).toHaveBeenCalledWith({
      type: 'aa:review',
      runId: 7,
      action: 'fill_with_extension',
    });
  });

  it('openApplication fetches the plan then opens the apply URL', async () => {
    sendMessage.mockResolvedValue({
      applyUrl: 'https://solides.example.com/apply',
    });
    await runActionWork('openApplication')(9);
    expect(sendMessage).toHaveBeenCalledWith({
      type: 'aa:fill-plan',
      runId: 9,
    });
    expect(tabsCreate).toHaveBeenCalledWith({
      url: 'https://solides.example.com/apply',
    });
  });

  it('markSubmitted sends the mark_submitted review action', async () => {
    sendMessage.mockResolvedValue({ ok: true });
    await runActionWork('markSubmitted')(3);
    expect(sendMessage).toHaveBeenCalledWith({
      type: 'aa:review',
      runId: 3,
      action: 'mark_submitted',
    });
  });
});

describe('openOptions', () => {
  it('opens the extension options page', () => {
    openOptions();
    expect(openOptionsPage).toHaveBeenCalled();
  });
});
