/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */
// jscpd:ignore-start - spec boilerplate (imports, jest.mock) must live in each spec file.
import type { ActiveFill } from '../../api/activeFill';
import {
  type BrowserMock,
  driverReports,
  type ReportMessage,
} from '../../testkit/boundedFillE2e';
import type { SentReport } from '../../testkit/browser.mock';
import { filledKeys } from '../../testkit/fillReportAssertions';
import {
  defaultSpecFor,
  installCssEscape,
  makeActiveFill,
  makeFormField,
  resetDriverSpecDom,
  restoreDriverSpecDom,
  siteEntryFor,
} from '../../testkit/specHelpers';
import { runSolidesFill } from './driver';

const CTX = { entry: siteEntryFor('solides'), spec: defaultSpecFor('solides') };

jest.mock('wxt/browser', () => ({
  browser: {
    runtime: {
      sendMessage: jest.fn<Promise<void>, [ReportMessage]>(),
    },
  },
}));

const { browser: browserMock } = jest.requireMock<BrowserMock>('wxt/browser');
const sendMessage = browserMock.runtime.sendMessage;
// jscpd:ignore-end

const APPLY_URL = 'https://solides.example.com/curriculo?vacancyId=1';
function fillFor(
  overrides: Partial<Parameters<typeof makeActiveFill>[0]> = {},
): ActiveFill {
  return makeActiveFill({
    runId: 7,
    provider: 'solides',
    applyUrl: APPLY_URL,
    ...overrides,
  });
}

function missedLabels(sent: SentReport[]): string[] {
  return sent.flatMap((r) => (r.missed ?? []).map((m) => m.label));
}

const FIRST_PAGE = `
  <form>
    <label for="nome">Nome completo</label>
    <input id="nome" name="nome" />
    <label for="email">E-mail</label>
    <input id="email" name="email" />
    <button class="next" type="button">Próximo</button>
    <button type="button">Enviar</button>
  </form>`;

const SECOND_PAGE = `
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
  showPage(FIRST_PAGE, () => {
    showPage(SECOND_PAGE, () => {
      document.body.innerHTML = PAGE_3_REVIEW;
      document.querySelector('#submit')?.addEventListener('click', submitSpy);
    });
  });
}

beforeAll(installCssEscape);

beforeEach(() => {
  resetDriverSpecDom('/curriculo?vacancyId=1');
});

afterEach(restoreDriverSpecDom);

async function drive(active: ActiveFill): Promise<void> {
  const run = runSolidesFill(active, CTX);
  await jest.advanceTimersByTimeAsync(120_000);
  await run;
}

function expectLoginWallReport(submitSpy: jest.Mock): void {
  expect(sendMessage).toHaveBeenCalledTimes(1);
  const [call] = sendMessage.mock.calls;
  expect(call?.[0]).toMatchObject({ type: 'aa:report', runId: 7 });
  const [report] = driverReports(sendMessage);
  expect(report).toMatchObject({
    done: false,
    pageCount: 0,
    filled: [],
    missed: [],
  });
  expect(report?.blocker).toContain('login required');
  expect(submitSpy).not.toHaveBeenCalled();
}

describe('runSolidesFill - login wall', () => {
  it('reports a login blocker and never touches the form', async () => {
    window.history.pushState({}, '', '/login');
    const submitSpy = jest.fn();
    showPage(FIRST_PAGE);
    document
      .querySelector('button:not(.next)')
      ?.addEventListener('click', submitSpy);

    await drive(fillFor({ slots: { email: 'a@b.c' } }));

    expectLoginWallReport(submitSpy);
    expect(document.querySelector('#email')).not.toBeNull();
  });
});

describe('runSolidesFill - wizard flow', () => {
  it('fills each page, advances, and stops before the submit page', async () => {
    const submitSpy = jest.fn();
    wireThreePageWizard(submitSpy);

    await drive(
      fillFor({
        slots: {
          full_name: 'Ada Lovelace',
          email: 'ada@example.com',
          location: 'São Paulo',
        },
      }),
    );

    const sent = driverReports(sendMessage);
    expect(sent.at(-1)).toMatchObject({ done: true, pageCount: 3 });
    expect(filledKeys(sent)).toEqual(
      expect.arrayContaining(['nome', 'email', 'cidade']),
    );
    expect(missedLabels(sent)).toContain('Cor favorita');

    // The review page's submit button was never clicked.
    expect(submitSpy).not.toHaveBeenCalled();
    expect(document.querySelector('#submit')).not.toBeNull();
  });
});

describe('runSolidesFill - bounds and fallbacks', () => {
  it('stops after MAX_PAGES when the wizard never ends', async () => {
    document.body.innerHTML = `
      <form>
        <label for="email">E-mail</label>
        <input id="email" name="email" />
        <button class="next" type="button">Próximo</button>
      </form>`;

    await drive(fillFor({ slots: { email: 'a@b.c' } }));

    const sent = driverReports(sendMessage);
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
      fillFor({
        formFields: [makeFormField({ key: 'empresa', label: 'Empresa' })],
        proposedAnswers: {
          empresa: { value: 'Acme Corp', source: 'resume', confidence: 0.9 },
        },
      }),
    );

    const sent = driverReports(sendMessage);
    expect(sent.at(-1)).toMatchObject({ done: true, pageCount: 1 });
    expect(missedLabels(sent)).not.toContain('Empresa');
    expect(sent.flatMap((r) => (r.filled ?? []).map((f) => f.label))).toContain(
      'Empresa',
    );
    expect(document.querySelector<HTMLInputElement>('#emp')?.value).toBe(
      'Acme Corp',
    );
  });
});

describe('runSolidesFill - combobox fields', () => {
  it('opens the listbox and picks the matching option', async () => {
    document.body.innerHTML = `
      <form>
        <div class="field">
          <span>Cidade</span>
          <div role="combobox" id="cidade" aria-label="Cidade" tabindex="0"></div>
          <ul role="listbox" hidden>
            <li role="option">São Paulo</li>
            <li role="option">Rio de Janeiro</li>
          </ul>
        </div>
        <button type="button">Enviar</button>
      </form>`;
    const box = document.getElementById('cidade') as HTMLElement;
    box.addEventListener('click', () => {
      const list = box.parentElement?.querySelector('[role="listbox"]');
      if (list) list.removeAttribute('hidden');
    });

    await drive(fillFor({ slots: { location: 'Rio de Janeiro' } }));

    const sent = driverReports(sendMessage);
    const filled = sent.flatMap((r) => r.filled ?? []);
    expect(filled.map((f) => f.label)).toContain('Cidade');
    expect(
      document.querySelector('[role="listbox"]')?.hasAttribute('hidden'),
    ).toBe(false);
  });
});

describe('runSolidesFill - settle edge cases', () => {
  it('retries until late-mounted fields appear, then fills once', async () => {
    document.body.innerHTML = '<div id="app"></div>';
    setTimeout(() => {
      (document.getElementById('app') as HTMLElement).innerHTML = `
        <form>
          <label for="emp">Empresa</label>
          <input id="emp" name="emp" />
          <button type="button">Enviar</button>
        </form>`;
    }, 2500);

    await drive(
      fillFor({
        formFields: [makeFormField({ key: 'empresa', label: 'Empresa' })],
        proposedAnswers: {
          empresa: { value: 'Acme Corp', source: 'resume', confidence: 0.9 },
        },
      }),
    );

    const sent = driverReports(sendMessage);
    expect(sent).toHaveLength(2);
    expect(sent[0]?.done).toBe(false);
    expect(sent.at(-1)).toMatchObject({ done: true, pageCount: 1 });
    expect(sent[0]?.filled.map((f) => f.label)).toContain('Empresa');
    expect(document.querySelector<HTMLInputElement>('#emp')?.value).toBe(
      'Acme Corp',
    );
  });

  it('waits out the settle budget before declaring the wizard empty', async () => {
    document.body.innerHTML = '<div id="app"></div>';
    const run = runSolidesFill(fillFor(), CTX);
    await jest.advanceTimersByTimeAsync(8_999);
    expect(sendMessage).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(501);
    await run;
    const sent = driverReports(sendMessage);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ done: true, pageCount: 1 });
  });

  it('treats a fields-less page as end-of-wizard even with a next button', async () => {
    const nextSpy = jest.fn();
    showPage('<button class="next" type="button">Próximo</button>', nextSpy);

    await drive(fillFor());

    const sent = driverReports(sendMessage);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ done: true, pageCount: 1 });
    expect(nextSpy).not.toHaveBeenCalled();
    expect(document.querySelector('button.next')).not.toBeNull();
  });

  it('never advances through a next-like control that is the submit boundary', async () => {
    const boundarySpy = jest.fn();
    document.body.innerHTML = `
      <form>
        <label for="emp">Empresa</label>
        <input id="emp" name="emp" />
        <button type="button" id="limit">Continuar e enviar</button>
      </form>`;
    document.getElementById('limit')?.addEventListener('click', boundarySpy);

    await drive(
      fillFor({
        formFields: [makeFormField({ key: 'empresa', label: 'Empresa' })],
        proposedAnswers: {
          empresa: { value: 'Acme', source: 'resume', confidence: 0.9 },
        },
      }),
    );

    const sent = driverReports(sendMessage);
    expect(sent.at(-1)).toMatchObject({ done: true, pageCount: 1 });
    expect(boundarySpy).not.toHaveBeenCalled();
  });

  it('waits the full post-click settle before reading the next page', async () => {
    showPage(FIRST_PAGE, () => {
      document.body.innerHTML = `
        <form>
          <label for="cidade">Cidade</label>
          <input id="cidade" name="cidade" />
          <button type="button">Enviar</button>
        </form>`;
    });

    const run = runSolidesFill(
      fillFor({ slots: { email: 'a@b.c', location: 'São Paulo' } }),
      CTX,
    );
    await jest.advanceTimersByTimeAsync(1_000);
    // The click swaps the DOM synchronously; the settle sleep delays the
    // page-2 read, so nothing from page 2 may be reported or filled yet.
    expect(driverReports(sendMessage).some((r) => r.pageCount === 2)).toBe(
      false,
    );
    expect(document.querySelector<HTMLInputElement>('#cidade')?.value).toBe('');
    await jest.advanceTimersByTimeAsync(1_000);
    expect(
      driverReports(sendMessage).some(
        (r) => r.pageCount === 2 && r.done === false,
      ),
    ).toBe(true);
    expect(document.querySelector<HTMLInputElement>('#cidade')?.value).toBe(
      'São Paulo',
    );
    await run;
  });
});
