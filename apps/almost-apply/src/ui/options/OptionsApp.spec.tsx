/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */

jest.mock('../../api/settings', () => ({
  DEFAULT_API_BASE_URL: 'https://api.example.com',
  getSettings: jest.fn(),
}));

jest.mock('./optionsSaves', () => ({
  saveSettingsFlow: jest.fn(),
  testConnectionFlow: jest.fn(),
}));

jest.mock('./boundaryOptions', () => ({
  listBoundaryStates: jest.fn(() => Promise.resolve([])),
  saveBoundaryDraft: jest.fn(),
  resetBoundaryDraft: jest.fn(),
}));

import { act } from 'react';
import { getSettings } from '../../api/settings';
import { renderAndFlush } from '../../testkit/specHelpers';
import { App } from './OptionsApp';
import { saveSettingsFlow, testConnectionFlow } from './optionsSaves';

const getSettingsMock = getSettings as jest.Mock;
const saveFlowMock = saveSettingsFlow as jest.Mock;
const testFlowMock = testConnectionFlow as jest.Mock;

function renderApp() {
  return renderAndFlush(<App />);
}

function buttonByText(container: HTMLElement, text: string) {
  return [...container.querySelectorAll('button')].find(
    (b) => b.textContent === text,
  );
}

function setInputValue(input: Element, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set?.bind(input);
  setter?.(value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

afterEach(() => {
  document.body.innerHTML = '';
  jest.clearAllMocks();
});

describe('OptionsApp', () => {
  it('loads saved settings into the fields', async () => {
    getSettingsMock.mockResolvedValue({
      apiBaseUrl: 'https://saved.example.com',
      apiKey: 'jt_saved',
    });
    const { container, unmount } = await renderApp();
    const inputs = [...container.querySelectorAll('input')];
    expect(inputs[0]?.value).toBe('https://saved.example.com');
    expect(inputs[1]?.value).toBe('jt_saved');
    unmount();
  });

  it('invokes the save flow with the current field values', async () => {
    getSettingsMock.mockResolvedValue({ apiBaseUrl: '', apiKey: '' });
    saveFlowMock.mockResolvedValue(undefined);
    const { container, unmount } = await renderApp();
    const inputs = [...container.querySelectorAll('input')];
    await act(async () => {
      setInputValue(inputs[0] as Element, 'https://new.example.com');
      setInputValue(inputs[1] as Element, 'jt_new');
      await Promise.resolve();
    });
    await act(async () => {
      buttonByText(container, 'Save')?.dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
      await Promise.resolve();
    });
    expect(saveFlowMock).toHaveBeenCalledWith(
      'https://new.example.com',
      'jt_new',
      expect.any(Function),
      expect.any(Function),
    );
    unmount();
  });

  it('invokes the connection test flow', async () => {
    getSettingsMock.mockResolvedValue({
      apiBaseUrl: 'https://x',
      apiKey: 'k',
    });
    testFlowMock.mockResolvedValue(undefined);
    const { container, unmount } = await renderApp();
    await act(async () => {
      buttonByText(container, 'Test connection')?.dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
      await Promise.resolve();
    });
    expect(testFlowMock).toHaveBeenCalledWith(
      'https://x',
      'k',
      expect.any(Function),
    );
    unmount();
  });
});
