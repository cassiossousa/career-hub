/**
 * @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom
 * @jest-environment-options {"url":"https://apply.workable.com/huggingface/j/81B46579FE/apply/"}
 */
// End-to-end spec: drives runBoundedFill - the real content-script
// orchestration (site resolution -> boundary verify -> driver dispatch
// -> aa:report) - against the inspected Workable apply DOM. The driver
// spec covers runWorkableFill in isolation; this proves the whole path.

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
import { WORKABLE_FORM, workableActiveFill } from '../../testkit/workableForm';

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

describe('runBoundedFill - Workable apply page (end-to-end)', () => {
  it('resolves the site, verifies the boundary, fills, and reports done', async () => {
    const submitSpy = jest.fn();
    document.body.innerHTML = WORKABLE_FORM;
    document
      .querySelector('[data-ui="apply-button"]')
      ?.addEventListener('click', submitSpy);
    mockHarness.activeFill = workableActiveFill();

    const sent = await driveBoundedFill(mockHarness);

    // Site resolution + host check + boundary verify + dispatch all ran:
    // exactly one terminal aa:report, done, one page.
    expectSingleDoneReport(sent);
    expectReportFilledKeys(sent, [
      'firstname',
      'email',
      'input_phone',
      'cover_letter',
      'CA_2',
    ]);

    expectFieldValue('#firstname', 'Ada');
    expectFieldValue('#email', 'ada@example.com');
    expectFieldValue('#cover_letter', 'Cover letter body.');
    expectFieldValue('[name="CA_2"]', '180000');

    // The type="submit" apply button was never clicked.
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it('stays inert on the posting page (no /apply suffix)', async () => {
    await expectBoundedFillInert(
      mockHarness,
      '/huggingface/j/81B46579FE',
      workableActiveFill(),
    );
  });
});
