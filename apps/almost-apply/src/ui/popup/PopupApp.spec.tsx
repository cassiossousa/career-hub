/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */

// jscpd:ignore-start - jest.mock must live in each spec file (hoisted per-module).
jest.mock('wxt/browser', () => ({
  browser: {
    runtime: {
      sendMessage: jest.fn(),
      openOptionsPage: jest.fn(),
    },
    tabs: { create: jest.fn() },
  },
}));

jest.mock('../../api/settings', () => ({
  getSettings: jest.fn(),
}));

// jscpd:ignore-end

import { act } from 'react';
import { browser } from 'wxt/browser';
import { getSettings } from '../../api/settings';
import { makeApplyRun, renderAndFlush } from '../../testkit/specHelpers';
import { App } from './PopupApp';

const sendMessage = browser.runtime.sendMessage as jest.Mock;
const getSettingsMock = getSettings as jest.Mock;

function renderApp() {
  return renderAndFlush(<App />);
}

afterEach(() => {
  document.body.innerHTML = '';
  jest.clearAllMocks();
});

describe('PopupApp', () => {
  it('shows the setup prompt when no API key is configured', async () => {
    getSettingsMock.mockResolvedValue({ apiBaseUrl: 'https://x', apiKey: '' });
    const { container, unmount } = await renderApp();
    expect(container.textContent).toContain('Connect to your job tracker');
    unmount();
  });

  it('lists interesting runs and filters out submitted ones', async () => {
    getSettingsMock.mockResolvedValue({
      apiBaseUrl: 'https://x',
      apiKey: 'k',
    });
    sendMessage.mockResolvedValue({
      runs: [
        makeApplyRun({ id: 1 }),
        makeApplyRun({ id: 2, status: 'submitted' }),
      ],
    });
    const { container, unmount } = await renderApp();
    expect(container.textContent).toContain('#1 | solides');
    expect(container.textContent).not.toContain('#2');
    unmount();
  });

  it('shows the error state when listing runs fails', async () => {
    getSettingsMock.mockResolvedValue({
      apiBaseUrl: 'https://x',
      apiKey: 'k',
    });
    sendMessage.mockRejectedValue(new Error('list exploded'));
    const { container, unmount } = await renderApp();
    expect(container.textContent).toContain('list exploded');
    unmount();
  });

  it('claim action sends aa:claim and closes the popup', async () => {
    getSettingsMock.mockResolvedValue({
      apiBaseUrl: 'https://x',
      apiKey: 'k',
    });
    sendMessage.mockResolvedValue({ runs: [makeApplyRun({ id: 9 })] });
    const closeSpy = jest
      .spyOn(window, 'close')
      .mockImplementation(() => undefined);
    const { container, unmount } = await renderApp();
    const claim = [...container.querySelectorAll('button')].find(
      (b) => b.textContent === 'Start fill',
    );
    expect(claim).toBeDefined();
    await act(async () => {
      claim?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await Promise.resolve();
    });
    expect(sendMessage).toHaveBeenCalledWith({ type: 'aa:claim', runId: 9 });
    expect(closeSpy).toHaveBeenCalled();
    closeSpy.mockRestore();
    unmount();
  });
});
