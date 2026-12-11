import { render, screen } from '@testing-library/react';
import { TranslationProvider } from '../../i18n/Provider';
import {
  installSiteDataSpecLifecycle,
  mockFetch,
} from '../../test/siteDataFixture';
import { WorkExperience } from './WorkExperience';

installSiteDataSpecLifecycle();

describe('WorkExperience', () => {
  it('renders roles newest first with company, title, and bullets', async () => {
    mockFetch();
    render(
      <TranslationProvider>
        <WorkExperience />
      </TranslationProvider>,
    );

    expect(
      screen.getByRole('heading', { level: 1, name: 'Work Experience' }),
    ).toBeInTheDocument();

    const older = await screen.findByText('Older Corp');
    const newer = screen.getByText('Newer Corp');
    expect(
      newer.compareDocumentPosition(older) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);

    expect(screen.getByText('Senior Developer')).toBeInTheDocument();
    expect(screen.getByText(/Remote \|/)).toBeInTheDocument();
    expect(screen.getByText('Newer bullet one')).toBeInTheDocument();
    expect(screen.getByText('Newer bullet two')).toBeInTheDocument();
    expect(screen.getByText('Older bullet')).toBeInTheDocument();
  });
});
