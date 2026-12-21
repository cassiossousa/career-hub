import { assertDriverCoverage, SITE_REGISTRY } from './siteRegistry';

describe('assertDriverCoverage', () => {
  it('passes when every declared driver id has a dispatch entry', () => {
    const drivers = Object.fromEntries(
      SITE_REGISTRY.map((entry) => [entry.driver, () => undefined]),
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
