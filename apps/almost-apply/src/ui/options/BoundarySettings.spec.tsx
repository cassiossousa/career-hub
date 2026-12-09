/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */

// jscpd:ignore-start - jest.mock must live in each spec file (hoisted per-module).
jest.mock('./boundaryOptions', () => ({
  listBoundaryStates: jest.fn(),
  saveBoundaryDraft: jest.fn(),
  resetBoundaryDraft: jest.fn(),
}));

// jscpd:ignore-end

import { act } from 'react';
import {
  renderAndFlush,
  renderIntoDom,
  siteEntryFor,
} from '../../testkit/specHelpers';
import { BoundarySettings } from './BoundarySettings';
import type { BoundarySiteState } from './boundaryOptions';
import {
  listBoundaryStates,
  resetBoundaryDraft,
  saveBoundaryDraft,
} from './boundaryOptions';

const listMock = listBoundaryStates as jest.Mock;
const saveMock = saveBoundaryDraft as jest.Mock;
const resetMock = resetBoundaryDraft as jest.Mock;

function stateFor(
  siteId: 'solides' | 'greenhouse',
  source: BoundarySiteState['source'],
  draft = { selector: '', labelPattern: '' },
): BoundarySiteState {
  const entry = siteEntryFor(siteId);
  return {
    entry:
      source === 'override'
        ? { ...entry, siteId: 'lever', name: 'Lever' }
        : entry,
    spec: source === 'none' ? null : { labelPattern: 'enviar' },
    source,
    draft,
  };
}

function click(el: Element | null): void {
  if (!el) throw new Error('expected element');
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
}

function typeInto(input: HTMLInputElement, value: string): void {
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    'value',
  )?.set?.bind(input);
  act(() => {
    setter?.(value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

beforeEach(() => {
  listMock.mockResolvedValue([stateFor('solides', 'default')]);
  saveMock.mockResolvedValue({ kind: 'saved' });
  resetMock.mockResolvedValue(undefined);
});

afterEach(() => {
  document.body.innerHTML = '';
  jest.clearAllMocks();
});

describe('BoundarySettings', () => {
  it('shows a loading hint before states arrive', () => {
    listMock.mockReturnValue(new Promise(() => undefined));
    const { container, unmount } = renderIntoDom(<BoundarySettings />);
    expect(container.textContent).toContain('Loading');
    unmount();
  });

  it('renders each site card with its source label', async () => {
    listMock.mockResolvedValue([
      stateFor('solides', 'default'),
      stateFor('greenhouse', 'override'),
      stateFor('greenhouse', 'none'),
    ]);
    const { container, unmount } = await renderAndFlush(<BoundarySettings />);
    expect(container.textContent).toContain('Using the built-in spec.');
    expect(container.textContent).toContain('Custom spec saved.');
    expect(container.textContent).toContain(
      'No boundary defined - autofill is blocked for this site.',
    );
    unmount();
  });

  it('saves an edited draft and reports success', async () => {
    const { container, unmount } = await renderAndFlush(<BoundarySettings />);
    const input = container.querySelector<HTMLInputElement>(
      '[data-agent-id="boundary-selector-solides"] input',
    );
    if (!input) throw new Error('expected selector input');
    typeInto(input, '#send-app');
    const pattern = container.querySelector<HTMLInputElement>(
      '[data-agent-id="boundary-pattern-solides"] input',
    );
    if (!pattern) throw new Error('expected pattern input');
    typeInto(pattern, 'submit|enviar');

    await act(async () => {
      click(container.querySelector('[data-agent-id="boundary-save-solides"]'));
      await Promise.resolve();
    });

    expect(saveMock).toHaveBeenCalledWith('solides', {
      selector: '#send-app',
      labelPattern: 'submit|enviar',
    });
    expect(container.textContent).toContain('Boundary saved.');
    unmount();
  });

  it('surfaces the validation error when saving fails', async () => {
    saveMock.mockResolvedValue({
      kind: 'invalid',
      error: 'Invalid CSS selector: [[',
    });
    const { container, unmount } = await renderAndFlush(<BoundarySettings />);

    await act(async () => {
      click(container.querySelector('[data-agent-id="boundary-save-solides"]'));
      await Promise.resolve();
    });

    expect(container.textContent).toContain('Invalid CSS selector');
    unmount();
  });

  it('resets a site to its built-in spec', async () => {
    const { container, unmount } = await renderAndFlush(<BoundarySettings />);

    await act(async () => {
      click(
        container.querySelector('[data-agent-id="boundary-reset-solides"]'),
      );
      await Promise.resolve();
    });

    expect(resetMock).toHaveBeenCalledWith('solides');
    expect(container.textContent).toContain('Reset to the built-in spec.');
    unmount();
  });
});
