/**
 * @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom
 * @jest-environment-options {"url":"https://job-boards.greenhouse.io/figma/jobs/5426468004"}
 */
// End-to-end spec: drives runBoundedFill - the real content-script
// orchestration (site resolution -> boundary verify -> driver dispatch
// -> aa:report) - against the inspected Greenhouse apply DOM. The driver
// spec covers runGreenhouseFill in isolation; this proves the whole path.
import {
  createBoundedFillHarness,
  driveBoundedFill,
  expectBoundedFillInert,
  installBoundedFillLifecycle,
  type SentMessage,
} from '../../testkit/boundedFillE2e';
import {
  expectFieldValue,
  expectReportFilledKeys,
  expectSingleDoneReport,
} from '../../testkit/fillReportAssertions';
import {
  GREENHOUSE_FORM,
  greenhouseActiveFill,
  installGreenhouseLocationOptions,
} from '../../testkit/greenhouseForm';

const mockHarness = createBoundedFillHarness();

// jscpd:ignore-start - jest.mock must live in each spec file (hoisted per-module).
jest.mock('wxt/browser', () => ({
  browser: {
    runtime: {
      sendMessage: jest.fn((message: SentMessage) => {
        mockHarness.messages.push(message);
        if (message.type === 'aa:get-active-fill') {
          return Promise.resolve(mockHarness.activeFill);
        }
        return Promise.resolve(undefined);
      }),
    },
    storage: {
      local: {
        get: jest.fn((key: string) =>
          Promise.resolve({ [key]: mockHarness.storage.get(key) }),
        ),
        set: jest.fn((items: Record<string, unknown>) => {
          for (const [k, v] of Object.entries(items)) {
            mockHarness.storage.set(k, v);
          }
          return Promise.resolve();
        }),
      },
    },
  },
}));
// jscpd:ignore-end

installBoundedFillLifecycle(mockHarness);
beforeAll(installGreenhouseLocationOptions);

describe('runBoundedFill - Greenhouse apply page (end-to-end)', () => {
  it('resolves the site, verifies the boundary, fills, and reports done', async () => {
    const submitSpy = jest.fn();
    document.body.innerHTML = GREENHOUSE_FORM;
    document
      .querySelector('button[type="submit"]')
      ?.addEventListener('click', submitSpy);
    mockHarness.activeFill = greenhouseActiveFill();

    const sent = await driveBoundedFill(mockHarness);

    // Site resolution + host check + boundary verify + dispatch all ran:
    // exactly one terminal aa:report, done, one page.
    expectSingleDoneReport(sent);
    expectReportFilledKeys(sent, [
      'first_name',
      'last_name',
      'email',
      'phone',
      'candidate-location',
      'question_12497118004',
      'question_12497119004',
      'question_12497120004',
    ]);

    expectFieldValue('#first_name', 'Ada');
    expectFieldValue('#email', 'ada@example.com');
    expectFieldValue('#question_12497120004', 'To design with Figmates.');

    // Neither Apply nor Submit application was ever clicked.
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it('stays inert on a non-job URL (no /jobs/ path)', async () => {
    await expectBoundedFillInert(mockHarness, '/figma', greenhouseActiveFill());
  });
});
