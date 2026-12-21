/**
 * @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom
 */

// A scaffolded board id with no DRIVERS entry must fail loudly at load.
jest.mock('./siteRegistry', () => {
  const actual =
    jest.requireActual<typeof import('./siteRegistry')>('./siteRegistry');
  return {
    ...actual,
    SITE_DRIVER_IDS: [...actual.SITE_DRIVER_IDS, 'bogus-board'],
  };
});

describe('runBoundedFill driver registry guard', () => {
  it('throws at load when a declared driver id has no registered driver', async () => {
    await expect(import('./runBoundedFill')).rejects.toThrow(
      "no driver registered for 'bogus-board'",
    );
  });
});
