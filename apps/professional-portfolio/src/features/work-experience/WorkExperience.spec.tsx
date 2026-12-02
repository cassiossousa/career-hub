import { render, screen } from '@testing-library/react';
import { TranslationProvider } from '../../i18n/Provider';
import { mockPortfolioSiteData } from '../../test/portfolioSiteDataMock';
import WorkExperience from './WorkExperience';

jest.mock('../../services/portfolio/siteData', () =>
  mockPortfolioSiteData({ projects: [] }),
);

describe('WorkExperience', () => {
  it('renders roles newest first with company, title, and bullets', () => {
    render(
      <TranslationProvider>
        <WorkExperience />
      </TranslationProvider>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Work Experience' }),
    ).toBeInTheDocument();

    const older = screen.getByText('Older Corp');
    const newer = screen.getByText('Newer Corp');
    expect(
      newer.compareDocumentPosition(older) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    expect(screen.getByText('Senior Developer')).toBeInTheDocument();
    expect(screen.getByText(/Remote \|/)).toBeInTheDocument();
    expect(screen.getByText('Newer bullet one')).toBeInTheDocument();
    expect(screen.getByText('Newer bullet two')).toBeInTheDocument();
    expect(screen.getByText('Older bullet')).toBeInTheDocument();
  });
});
