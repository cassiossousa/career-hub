import { render, screen } from '@testing-library/react';
import { TranslationProvider } from '../../i18n/Provider';
import { mockPortfolioSiteData } from '../../test/portfolioSiteDataMock';
import { Home } from './Home';

jest.mock('../../services/portfolio/siteData', () => mockPortfolioSiteData());

describe('Home', () => {
  it('renders the hero content from the site document', () => {
    render(
      <TranslationProvider>
        <Home />
      </TranslationProvider>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Fixture Person' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'Fixture Headline' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Fixture Subtitle')).toBeInTheDocument();
    expect(screen.getByText('Fixture summary text.')).toBeInTheDocument();
  });
});
