/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */

import { act } from 'react';
import { SETTINGS_KEY } from '../../api/settings';
import { mockBrowserState } from '../../testkit/browser.mock';
import { installFetchStub } from '../../testkit/fetchStub';
import {
  buttonByText,
  installUiSpecBrowserLifecycle,
  renderAndFlush,
  setNativeInputValue,
} from '../../testkit/specHelpers';
import { App } from './OptionsApp';

installUiSpecBrowserLifecycle();
const fetchStub = installFetchStub();

function seedSettings(apiBaseUrl: string, apiKey: string): void {
  mockBrowserState.ui.local.set(SETTINGS_KEY, { apiBaseUrl, apiKey });
}

async function flushAsync(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('OptionsApp', () => {
  it('loads saved settings into the fields', async () => {
    seedSettings('https://saved.example.com', 'jt_saved');
    const { container, unmount } = await renderAndFlush(<App />);
    const inputs = [...container.querySelectorAll('input')];
    expect(inputs[0]?.value).toBe('https://saved.example.com');
    expect(inputs[1]?.value).toBe('jt_saved');
    unmount();
  });

  it('saves the field values to extension storage', async () => {
    seedSettings('', '');
    const { container, unmount } = await renderAndFlush(<App />);
    const inputs = [...container.querySelectorAll('input')];
    await act(async () => {
      setNativeInputValue(inputs[0] as Element, 'https://new.example.com');
      setNativeInputValue(inputs[1] as Element, 'jt_new');
      await Promise.resolve();
    });
    await act(async () => {
      buttonByText(container, 'Save')?.dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
      await Promise.resolve();
    });
    await flushAsync();
    expect(mockBrowserState.ui.local.get(SETTINGS_KEY)).toEqual({
      apiBaseUrl: 'https://new.example.com',
      apiKey: 'jt_new',
    });
    expect(container.textContent).toContain('Saved');
    unmount();
  });

  it('reports the connection result after testing', async () => {
    seedSettings('https://x', 'k');
    fetchStub.respond('apply-runs', { runs: [], total: 0 });
    const { container, unmount } = await renderAndFlush(<App />);
    await act(async () => {
      buttonByText(container, 'Test connection')?.dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
      await Promise.resolve();
    });
    await flushAsync();
    expect(container.textContent).toContain('Connected - 0 recent runs.');
    unmount();
  });
});
