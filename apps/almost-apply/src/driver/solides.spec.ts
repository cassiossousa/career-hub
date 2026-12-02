/** @jest-environment jsdom */
import type { ActiveFill } from '../lib/api';
import type { ApplyRun } from '../lib/types';
import { runSolidesFill } from './solides';

interface SentReport {
  done?: boolean;
  pageCount?: number;
  blocker?: string;
  filled?: Array<{ key: string; label: string }>;
  missed?: Array<{ key: string; label: string; reason?: string }>;
}

interface ReportMessage {
  type: string;
  runId: number;
  report: SentReport;
}

jest.mock('wxt/browser', () => ({
  browser: {
    runtime: {
      sendMessage: jest.fn<Promise<void>, [ReportMessage]>(),
    },
  },
}));

interface BrowserMock {
  browser: {
    runtime: {
      sendMessage: jest.MockedFunction<
        (message: ReportMessage) => Promise<void>
      >;
    };
  };
}

const { browser } = jest.requireMock<BrowserMock>('wxt/browser');
const sendMessage = browser.runtime.sendMessage;

type FormField = ApplyRun['formFields'][number];
type ProposedAnswer = ApplyRun['proposedAnswers'][string];

function makeFormField(overrides: Partial<FormField> = {}): FormField {
  return {
    key: 'field',
    label: 'Field',
    kind: 'text',
    required: false,
    options: [],
    section: null,
    ...overrides,
  };
}

function makeActiveFill(
  slots: Record<string, string> = {},
  formFields: FormField[] = [],
  proposedAnswers: Record<string, ProposedAnswer> = {},
): ActiveFill {
  return {
    runId: 7,
    startedAt: '2026-01-01T00:00:00.000Z',
    plan: {
      applyUrl: 'https://solides.example.com/curriculo?vacancyId=1',
      slots,
      run: {
        id: 7,
        applicationId: 1,
        jobId: 2,
        status: 'awaiting_fill',
        provider: 'solides',
        attempt: 1,
        formFields,
        proposedAnswers,
        result: null,
        artifacts: {},
        error: null,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        submittedAt: null,
      },
    },
  };
}

function reports(): SentReport[] {
  return sendMessage.mock.calls.map(([message]) => message.report);
}

const PAGE_1 = `
  <form>
    <label for="nome">Nome completo</label>
    <input id="nome" name="nome" />
    <label for="email">E-mail</label>
    <input id="email" name="email" />
    <button class="next" type="button">Próximo</button>
    <button type="button">Enviar</button>
  </form>`;

const PAGE_2 = `
  <form>
    <label for="cidade">Cidade</label>
    <select id="cidade" name="cidade">
      <option value="">Selecione</option>
      <option value="sp">São Paulo</option>
      <option value="rj">Rio de Janeiro</option>
    </select>
    <label for="cor">Cor favorita</label>
    <input id="cor" name="cor" />
    <button class="next" type="button">Avançar</button>
    <button type="button">Finalizar</button>
  </form>`;

const PAGE_3_REVIEW = `
  <div>
    <p>Revise suas respostas</p>
    <button type="button" id="submit">Enviar candidatura</button>
  </div>`;

/** Render a page and wire its ".next" button to swap in the next page. */
function showPage(html: string, onNext?: () => void): void {
  document.body.innerHTML = html;
  const next = document.querySelector<HTMLElement>('button.next');
  if (next && onNext) next.addEventListener('click', onNext);
}

function wireThreePageWizard(submitSpy: jest.Mock): void {
  showPage(PAGE_1, () =>
    showPage(PAGE_2, () => {
      document.body.innerHTML = PAGE_3_REVIEW;
      document.querySelector('#submit')?.addEventListener('click', submitSpy);
    }),
  );
}

beforeAll(() => {
  // jsdom does not implement CSS.escape; test ids are escape-safe.
  if (typeof CSS === 'undefined') {
    Object.defineProperty(globalThis, 'CSS', {
      value: { escape: (value: string) => value },
      configurable: true,
    });
  }
});

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  document.body.innerHTML = '';
  window.history.pushState({}, '', '/curriculo?vacancyId=1');
  jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: 10,
    bottom: 10,
    width: 10,
    height: 10,
    toJSON: () => ({}),
  });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  window.history.pushState({}, '', '/');
});

async function drive(active: ActiveFill): Promise<void> {
  const run = runSolidesFill(active);
  await jest.advanceTimersByTimeAsync(120_000);
  await run;
}

describe('runSolidesFill — mocked Sólides wizard, step by step', () => {
  it('reports a login blocker and never touches the form', async () => {
    window.history.pushState({}, '', '/login');
    const submitSpy = jest.fn();
    showPage(PAGE_1);
    document
      .querySelector('button:not(.next)')
      ?.addEventListener('click', submitSpy);

    await drive(makeActiveFill({ email: 'a@b.c' }));

    expect(sendMessage).toHaveBeenCalledTimes(1);
    expect(sendMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({
        type: 'aa:report',
        runId: 7,
        report: expect.objectContaining({
          done: false,
          pageCount: 0,
          blocker: expect.stringContaining('login required'),
        }),
      }),
    );
    expect(submitSpy).not.toHaveBeenCalled();
    expect(document.querySelector('#email')).not.toBeNull();
  });

  it('fills each page, advances, and stops before the submit page', async () => {
    const submitSpy = jest.fn();
    wireThreePageWizard(submitSpy);

    await drive(
      makeActiveFill({
        full_name: 'Ada Lovelace',
        email: 'ada@example.com',
        location: 'São Paulo',
      }),
    );

    const sent = reports();
    expect(sent.at(-1)).toMatchObject({ done: true, pageCount: 3 });

    const filledKeys = sent.flatMap((r) => (r.filled ?? []).map((f) => f.key));
    expect(filledKeys).toEqual(
      expect.arrayContaining(['nome', 'email', 'cidade']),
    );

    const missedLabels = sent.flatMap((r) =>
      (r.missed ?? []).map((m) => m.label),
    );
    expect(missedLabels).toContain('Cor favorita');

    // The review page's submit button was never clicked.
    expect(submitSpy).not.toHaveBeenCalled();
    expect(document.querySelector('#submit')).not.toBeNull();
  });

  it('stops after MAX_PAGES when the wizard never ends', async () => {
    document.body.innerHTML = `
      <form>
        <label for="email">E-mail</label>
        <input id="email" name="email" />
        <button class="next" type="button">Próximo</button>
      </form>`;

    await drive(makeActiveFill({ email: 'a@b.c' }));

    const sent = reports();
    expect(sent.at(-1)).toMatchObject({ done: true, pageCount: 15 });
  });

  it('falls back to proposedAnswers when no slot matches', async () => {
    showPage(`
      <form>
        <label for="emp">Empresa</label>
        <input id="emp" name="emp" />
        <button type="button">Enviar</button>
      </form>`);

    await drive(
      makeActiveFill(
        {},
        [makeFormField({ key: 'empresa', label: 'Empresa' })],
        {
          empresa: { value: 'Acme Corp', source: 'resume', confidence: 0.9 },
        },
      ),
    );

    const sent = reports();
    expect(sent.at(-1)).toMatchObject({ done: true, pageCount: 1 });
    expect((sent.at(-1)?.filled ?? []).map((f) => f.label)).toContain(
      'Empresa',
    );
    expect(document.querySelector<HTMLInputElement>('#emp')?.value).toBe(
      'Acme Corp',
    );
  });
});
