/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */

import { act } from 'react';
import { SETTINGS_KEY } from '../../api/settings';
import { mockBrowserState } from '../../testkit/browser.mock';
import {
  buttonByText,
  installUiSpecBrowserLifecycle,
  makeApplyRun,
  renderAndFlush,
} from '../../testkit/specHelpers';
import { App } from './PopupApp';

installUiSpecBrowserLifecycle();

function seedSettings(apiKey: string): void {
  mockBrowserState.ui.local.set(SETTINGS_KEY, {
    apiBaseUrl: 'https://x',
    apiKey,
  });
}

function stubListRuns(runs: unknown, error?: Error): void {
  mockBrowserState.ui.sendMessageHandler = (message) => {
    if (message.type === 'aa:list-runs') {
      return error ? { error: error.message } : { runs };
    }
    return undefined;
  };
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('PopupApp', () => {
  it('shows the setup prompt when no API key is configured', async () => {
    const { container, unmount } = await renderAndFlush(<App />);
    expect(container.textContent).toContain('Connect to your job tracker');
    unmount();
  });

  it('lists interesting runs and filters out submitted ones', async () => {
    seedSettings('k');
    stubListRuns([
      makeApplyRun({ id: 1 }),
      makeApplyRun({ id: 2, status: 'submitted' }),
    ]);
    const { container, unmount } = await renderAndFlush(<App />);
    expect(container.textContent).toContain('#1 | solides');
    expect(container.textContent).not.toContain('#2');
    unmount();
  });

  it('shows the error state when listing runs fails', async () => {
    seedSettings('k');
    stubListRuns([], new Error('list exploded'));
    const { container, unmount } = await renderAndFlush(<App />);
    expect(container.textContent).toContain('list exploded');
    unmount();
  });

  it('claim action sends aa:claim and closes the popup', async () => {
    seedSettings('k');
    const sent: Array<Record<string, unknown>> = [];
    mockBrowserState.ui.sendMessageHandler = (message) => {
      sent.push(message);
      if (message.type === 'aa:list-runs') {
        return { runs: [makeApplyRun({ id: 9 })] };
      }
      return undefined;
    };
    const closeSpy = jest
      .spyOn(window, 'close')
      .mockImplementation(() => undefined);
    const { container, unmount } = await renderAndFlush(<App />);
    const claim = buttonByText(container, 'Start fill');
    expect(claim).toBeDefined();
    await act(async () => {
      claim?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await Promise.resolve();
    });
    expect(sent).toContainEqual({ type: 'aa:claim', runId: 9 });
    expect(closeSpy).toHaveBeenCalled();
    closeSpy.mockRestore();
    unmount();
  });
});
