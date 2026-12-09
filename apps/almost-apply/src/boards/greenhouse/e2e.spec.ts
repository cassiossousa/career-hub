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

import type * as mockBrowserModule from '../../testkit/browserMock';

// jest.mock must live in each spec file (hoisted per-module); the factory
// body is shared via testkit - the `mock` prefix keeps it in scope.
jest.mock('wxt/browser', () =>
  jest
    .requireActual<typeof mockBrowserModule>('../../testkit/browserMock')
    .mockBrowserModule(),
);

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
