import { assertDriverCoverage, SITE_DRIVER_IDS } from './siteRegistry';

describe('assertDriverCoverage', () => {
  it('passes when every declared driver id has a dispatch entry', () => {
    const drivers = Object.fromEntries(
      SITE_DRIVER_IDS.map((id) => [id, () => undefined]),
    );
    expect(() => {
      assertDriverCoverage(drivers);
    }).not.toThrow();
  });

  it('throws naming the first declared id missing from the dispatch record', () => {
    expect(() => {
      assertDriverCoverage({});
    }).toThrow("no driver registered for 'solides'");
  });
});
