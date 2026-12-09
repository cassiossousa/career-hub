/**
 * @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom
 * @jest-environment-options {"url":"https://jobs.lever.co/leverdemo31341/44bb4814-7712-4d02-868a-733a5f82e3db/apply"}
 */
// End-to-end spec: drives runBoundedFill - the real content-script
// orchestration (site resolution -> boundary verify -> driver dispatch
// -> aa:report) - against the inspected Lever apply DOM. The driver spec
// covers runLeverFill in isolation; this proves the whole path.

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
import { leverActiveFill } from '../../testkit/leverForm';
import { LEVER_FORM } from '../../testkit/leverFormDom';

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

describe('runBoundedFill - Lever apply page (end-to-end)', () => {
  it('resolves the site, verifies the boundary, fills, and reports done', async () => {
    const submitSpy = jest.fn();
    document.body.innerHTML = LEVER_FORM;
    document.querySelector('#btn-submit')?.addEventListener('click', submitSpy);
    mockHarness.activeFill = leverActiveFill();

    const sent = await driveBoundedFill(mockHarness);

    // Site resolution + host check + boundary verify + dispatch all ran:
    // exactly one terminal aa:report, done, one page.
    expectSingleDoneReport(sent);
    expectReportFilledKeys(sent, [
      'name',
      'email',
      'phone',
      'location-input',
      'urls[LinkedIn]',
      'cards[3ff42316-79ec-4d7c-853e-572347e3a28b][field0]',
      'cards[c1ce6310-c81c-470c-abf7-48f9d598b8ee][field0]',
      'cards[079aa22b-4938-4a51-9440-350467201600][field0]',
      'cards[079aa22b-4938-4a51-9440-350467201600][field1]',
    ]);

    expectFieldValue('[name="name"]', 'Ada Lovelace');
    expectFieldValue('[name="email"]', 'ada@example.com');
    expectFieldValue(
      '[name="cards[3ff42316-79ec-4d7c-853e-572347e3a28b][field0]"]',
      'Bachelor\u2019s degree',
    );
    expect(
      document.querySelector<HTMLInputElement>(
        'input[name="cards[079aa22b-4938-4a51-9440-350467201600][field0]"][value="3-5 years"]',
      )?.checked,
    ).toBe(true);

    // The JS-handled Submit application button was never clicked.
    expect(submitSpy).not.toHaveBeenCalled();
  });

  it('stays inert on the posting page (no /apply suffix)', async () => {
    await expectBoundedFillInert(
      mockHarness,
      '/leverdemo31341/44bb4814-7712-4d02-868a-733a5f82e3db',
      leverActiveFill(),
    );
  });
});
