import type { GithubProject, SiteDocument } from '../types/portfolioSite';
import { projectsFixture, siteDocumentFixture } from './portfolioSiteFixture';

/** Mutable hook result — specs override fields per test, then restore. */
export const portfolioSiteDataMockState: {
  document: SiteDocument | null;
  projects: GithubProject[];
} = {
  document: siteDocumentFixture,
  projects: projectsFixture,
};

export function mockPortfolioSiteData() {
  return {
    // eslint-disable-next-line @eslint-react/no-unnecessary-use-prefix -- mirrors the real hook export name
    usePortfolioSiteData: () => ({
      status: 'ready' as const,
      source: 'api' as const,
      document: portfolioSiteDataMockState.document,
      projects: portfolioSiteDataMockState.projects,
    }),
  };
}
