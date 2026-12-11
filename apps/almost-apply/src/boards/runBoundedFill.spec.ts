/**
 * @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom
 * @jest-environment-options {"url":"https://perfil.vagas.solides.com.br/curriculo?vacancyId=1"}
 */

import type { ActiveFill } from '../api/activeFill';
import type { SentReport } from '../testkit/boundedFillE2e';
import {
  installDomSpecLifecycle,
  makeActiveFill,
} from '../testkit/specHelpers';
import { BOUNDARIES_KEY } from './boundaryStore';

const PAGE_URL = 'https://perfil.vagas.solides.com.br/curriculo?vacancyId=1';
const APPLY_URL = PAGE_URL;

interface SentMessage {
  type: string;
  report?: SentReport;
}

const mockSentMessages: SentMessage[] = [];
const mockStorage = new Map<string, unknown>();
let mockActiveFill: ActiveFill | null = null;

// jscpd:ignore-start - jest.mock must live in each spec file (hoisted per-module).
jest.mock('wxt/browser', () => ({
  browser: {
    runtime: {
      sendMessage: jest.fn((message: SentMessage) => {
        mockSentMessages.push(message);
        if (message.type === 'aa:get-active-fill') {
          return Promise.resolve(mockActiveFill);
        }
        return Promise.resolve(undefined);
      }),
    },
    storage: {
      local: {
        get: jest.fn((key: string) =>
          Promise.resolve({ [key]: mockStorage.get(key) }),
        ),
        set: jest.fn((items: Record<string, unknown>) => {
          for (const [k, v] of Object.entries(items)) mockStorage.set(k, v);
          return Promise.resolve();
        }),
      },
    },
  },
}));

// jscpd:ignore-end

import { runBoundedFill } from './runBoundedFill';

function fillFor(applyUrl = APPLY_URL): ActiveFill {
  return makeActiveFill({
    runId: 7,
    provider: 'solides',
    applyUrl,
    slots: { email: 'a@b.c' },
  });
}

function reports(): SentReport[] {
  return mockSentMessages
    .filter((m) => m.type === 'aa:report')
    .map((m) => m.report as SentReport);
}

installDomSpecLifecycle();

beforeEach(() => {
  mockSentMessages.length = 0;
  mockStorage.clear();
  mockActiveFill = null;
  document.body.innerHTML = '';
  window.history.pushState({}, '', '/curriculo?vacancyId=1');
});

describe('runBoundedFill - inert paths', () => {
  it('does nothing on non-application pages (no message at all)', async () => {
    window.history.pushState({}, '', '/vaga/123');
    await runBoundedFill();
    expect(mockSentMessages).toEqual([]);
  });

  it('does nothing when no fill is active', async () => {
    await runBoundedFill();
    expect(mockSentMessages.map((m) => m.type)).toEqual(['aa:get-active-fill']);
  });

  it('does nothing when the page host differs from applyUrl', async () => {
    mockActiveFill = fillFor(
      'https://outra.vagas.solides.com.br/curriculo?v=2',
    );
    await runBoundedFill();
    expect(mockSentMessages.map((m) => m.type)).toEqual(['aa:get-active-fill']);
  });

  it('does nothing when applyUrl is malformed', async () => {
    mockActiveFill = fillFor('not a url');
    await runBoundedFill();
    expect(mockSentMessages.map((m) => m.type)).toEqual(['aa:get-active-fill']);
  });
});

describe('runBoundedFill - boundary gate', () => {
  it('reports a blocker and fills nothing when the boundary is disabled', async () => {
    mockActiveFill = fillFor();
    mockStorage.set(BOUNDARIES_KEY, { solides: {} });
    document.body.innerHTML = `
      <label for="email">E-mail</label>
      <input id="email" name="email" />
      <button type="button">Enviar candidatura</button>`;

    await runBoundedFill();

    const sent = reports();
    expect(sent).toHaveLength(1);
    expect(sent[0]?.done).toBe(false);
    expect(sent[0]?.blocker).toContain(
      'no submit boundary defined for solides',
    );
    expect(document.querySelector<HTMLInputElement>('#email')?.value).toBe('');
  });
});

describe('runBoundedFill - authorized fill', () => {
  it('fills fields on a verified page and reports done', async () => {
    mockActiveFill = fillFor();
    document.body.innerHTML = `
      <label for="email">E-mail</label>
      <input id="email" name="email" />
      <button type="button">Enviar candidatura</button>`;

    await runBoundedFill();

    const sent = reports();
    expect(sent.at(-1)?.done).toBe(true);
    expect(sent.at(-1)?.filled?.map((f) => f.key)).toContain('email');
    expect(document.querySelector<HTMLInputElement>('#email')?.value).toBe(
      'a@b.c',
    );
  });
});
