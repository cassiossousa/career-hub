import { render, screen } from '@testing-library/react';
import { TranslationProvider } from '../../i18n/Provider';
import {
  installSiteDataSpecLifecycle,
  mockFetch,
} from '../../test/siteDataFixture';
import { Home } from './Home';

installSiteDataSpecLifecycle();

describe('Home', () => {
  it('renders the hero content from the site document', async () => {
    mockFetch();
    render(
      <TranslationProvider>
        <Home />
      </TranslationProvider>,
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Fixture Person',
      }),
    ).toHaveTextContent('Fixture Person');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Fixture Headline' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Fixture Subtitle')).toBeInTheDocument();
    expect(screen.getByText('Fixture summary text.')).toBeInTheDocument();
  });
});
