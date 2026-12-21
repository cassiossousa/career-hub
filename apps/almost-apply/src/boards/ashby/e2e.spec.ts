/**
 * @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom
 * @jest-environment-options {"url":"https://jobs.ashbyhq.com/openai/8fb1615c-34bf-47c4-a1d1-b7b2f836bbd3/application"}
 */
// End-to-end spec: drives runBoundedFill - the real content-script
// orchestration (site resolution -> boundary verify -> driver dispatch
// -> aa:report) - against the inspected Ashby apply DOM. The driver
// spec covers runAshbyFill in isolation; this proves the whole path.

import { ASHBY_FORM, ashbyActiveFill } from '../../testkit/ashbyForm';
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

const mockHarness = createBoundedFillHarness();

installBoundedFillLifecycle(mockHarness);

describe('runBoundedFill - Ashby application page (end-to-end)', () => {
  it('resolves the site, verifies the boundary, fills, and reports done', async () => {
    const submitSpy = jest.fn();
    document.body.innerHTML = ASHBY_FORM;
    document
      .querySelector('button[type="submit"]')
      ?.addEventListener('click', submitSpy);
    mockHarness.activeFill = ashbyActiveFill();

    const sent = await driveBoundedFill(mockHarness);

    // Site resolution + host check + boundary verify + dispatch all ran:
    // exactly one terminal aa:report, done, one page.
    expectSingleDoneReport(sent);
    expectReportFilledKeys(sent, [
      '11111111-2222-3333-4444-555555555501',
      '_systemfield_email',
      '11111111-2222-3333-4444-555555555502',
      '11111111-2222-3333-4444-555555555503',
    ]);

    expectFieldValue('#_systemfield_email', 'ada@example.com');
    expectFieldValue(
      '[id="11111111-2222-3333-4444-555555555503"]',
      'https://www.linkedin.com/in/ada',
    );

    // The type="submit" apply button was never clicked.
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it('stays inert on the posting page (no /application suffix)', async () => {
    await expectBoundedFillInert(
      mockHarness,
      '/openai/8fb1615c-34bf-47c4-a1d1-b7b2f836bbd3',
      ashbyActiveFill(),
    );
  });
});
