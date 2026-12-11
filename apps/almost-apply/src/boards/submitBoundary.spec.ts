/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */
// jscpd:ignore-start - spec boilerplate (imports, jest.mock) must live in each spec file.
import type { ActiveFill } from '../api/activeFill';
import {
  type BrowserMock,
  driverReports,
  type ReportMessage,
} from '../testkit/boundedFillE2e';
import {
  defaultSpecFor,
  installCssEscape,
  makeActiveFill,
  resetDriverSpecDom,
  restoreDriverSpecDom,
  siteEntryFor,
} from '../testkit/specHelpers';
import { runGreenhouseFill } from './greenhouse/driver';
import type { DriverContext } from './siteRegistry';
import { runSolidesFill } from './solides/driver';

const SOLIDES_CTX: DriverContext = {
  entry: siteEntryFor('solides'),
  spec: { labelPattern: 'zz-no-such-boundary' },
};
const GREENHOUSE_CTX: DriverContext = {
  entry: siteEntryFor('greenhouse'),
  spec: defaultSpecFor('greenhouse'),
};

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

const SOLIDES_URL = 'https://solides.example.com/curriculo?vacancyId=1';
const GREENHOUSE_URL = 'https://job-boards.greenhouse.io/figma/jobs/1';

function fillFor(
  provider: 'solides' | 'greenhouse',
  applyUrl: string,
): ActiveFill {
  return makeActiveFill({
    runId: 3,
    provider,
    applyUrl,
    slots: { email: 'a@b.c' },
  });
}

function expectSingleBlockerReport(blocker: string, pageCount: number): void {
  const sent = driverReports(sendMessage);
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({ done: false, blocker, pageCount });
}

beforeAll(installCssEscape);

beforeEach(() => {
  resetDriverSpecDom('/');
});

afterEach(restoreDriverSpecDom);

describe('driver submit boundary gate', () => {
  it('solides reports a blocker and writes nothing when unidentifiable', async () => {
    window.history.pushState({}, '', '/curriculo?vacancyId=1');
    document.body.innerHTML = `
      <form>
        <label for="email">E-mail</label>
        <input id="email" name="email" />
        <button type="button">Salvar currículo</button>
        <button type="button">Cancelar</button>
      </form>`;

    const run = runSolidesFill(fillFor('solides', SOLIDES_URL), SOLIDES_CTX);
    await jest.advanceTimersByTimeAsync(120_000);
    await run;

    expectSingleBlockerReport(
      'submit boundary not found on solides - refusing to fill',
      1,
    );
    expect(document.querySelector<HTMLInputElement>('#email')?.value).toBe('');
  });

  it('greenhouse reports a blocker and fills nothing without a submit control', async () => {
    window.history.pushState({}, '', '/figma/jobs/1');
    document.body.innerHTML = `
      <form>
        <label for="email">Email*</label>
        <input id="email" />
        <button type="button">Save draft</button>
      </form>`;

    const run = runGreenhouseFill(
      fillFor('greenhouse', GREENHOUSE_URL),
      GREENHOUSE_CTX,
    );
    await jest.advanceTimersByTimeAsync(5_000);
    await run;

    expectSingleBlockerReport(
      'submit boundary not found on greenhouse - refusing to fill',
      0,
    );
    expect(document.querySelector<HTMLInputElement>('#email')?.value).toBe('');
  });
});
