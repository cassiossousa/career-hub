/** @jest-environment jsdom */
import type { ActiveFill } from '../lib/api';
import {
  type BrowserMock,
  driverReports,
  installCssEscape,
  makeActiveFill,
  makeFormField,
  type ReportMessage,
  resetDriverSpecDom,
  restoreDriverSpecDom,
} from '../specHelpers';
import { runSolidesFill } from './solides';

// jscpd:ignore-start — jest.mock must live in each spec file (hoisted per-module).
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
  showPage(PAGE_1, () => {
    showPage(PAGE_2, () => {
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

    await drive(
      makeActiveFill({
        runId: 7,
        provider: 'solides',
        applyUrl: 'https://solides.example.com/curriculo?vacancyId=1',
        slots: { email: 'a@b.c' },
      }),
    );

    expect(sendMessage).toHaveBeenCalledTimes(1);
    const message = sendMessage.mock.calls[0]?.[0];
    expect(message?.type).toBe('aa:report');
    expect(message?.runId).toBe(7);
    const report = driverReports(sendMessage)[0];
    expect(report?.done).toBe(false);
    expect(report?.pageCount).toBe(0);
    expect(report?.blocker).toContain('login required');
    expect(submitSpy).not.toHaveBeenCalled();
    expect(document.querySelector('#email')).not.toBeNull();
  });

  it('fills each page, advances, and stops before the submit page', async () => {
    const submitSpy = jest.fn();
    wireThreePageWizard(submitSpy);

    await drive(
      makeActiveFill({
        runId: 7,
        provider: 'solides',
        applyUrl: 'https://solides.example.com/curriculo?vacancyId=1',
        slots: {
          full_name: 'Ada Lovelace',
          email: 'ada@example.com',
          location: 'São Paulo',
        },
      }),
    );

    const sent = driverReports(sendMessage);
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

    await drive(
      makeActiveFill({
        runId: 7,
        provider: 'solides',
        applyUrl: 'https://solides.example.com/curriculo?vacancyId=1',
        slots: { email: 'a@b.c' },
      }),
    );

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
      makeActiveFill({
        runId: 7,
        provider: 'solides',
        applyUrl: 'https://solides.example.com/curriculo?vacancyId=1',
        formFields: [makeFormField({ key: 'empresa', label: 'Empresa' })],
        proposedAnswers: {
          empresa: { value: 'Acme Corp', source: 'resume', confidence: 0.9 },
        },
      }),
    );

    const sent = driverReports(sendMessage);
    expect(sent.at(-1)).toMatchObject({ done: true, pageCount: 1 });
    expect((sent.at(-1)?.filled ?? []).map((f) => f.label)).toContain(
      'Empresa',
    );
    expect(document.querySelector<HTMLInputElement>('#emp')?.value).toBe(
      'Acme Corp',
    );
  });
});
