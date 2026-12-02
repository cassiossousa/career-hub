import type { GithubProject, SiteDocument } from '../types/portfolioSite';
import { projectsFixture, siteDocumentFixture } from './portfolioSiteFixture';

/** Hook result shared by every mocked call in a spec file. */
const portfolioSiteDataMockState: {
  document: SiteDocument;
  projects: GithubProject[];
} = {
  document: siteDocumentFixture,
  projects: projectsFixture,
};

const portfolioSiteDataResult = () => ({
  status: 'ready' as const,
  source: 'api' as const,
  document: portfolioSiteDataMockState.document,
  projects: portfolioSiteDataMockState.projects,
});

export function mockPortfolioSiteData() {
  return { usePortfolioSiteData: portfolioSiteDataResult };
}
