import { projectsFixture, siteDocumentFixture } from './portfolioSiteFixture';

interface SiteDataMockOptions {
  projects?: unknown;
}

export function mockPortfolioSiteData(options: SiteDataMockOptions = {}) {
  return {
    // eslint-disable-next-line @eslint-react/no-unnecessary-use-prefix -- mirrors the real hook export name
    usePortfolioSiteData: () => ({
      status: 'ready' as const,
      source: 'api' as const,
      document: siteDocumentFixture,
      projects: options.projects ?? projectsFixture,
    }),
  };
}
