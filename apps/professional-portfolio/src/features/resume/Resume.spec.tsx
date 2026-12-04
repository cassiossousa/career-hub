import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { routePaths as resumePaths } from '../../app/routePaths';
import { TranslationProvider } from '../../i18n/Provider';
import { mockPortfolioSiteData } from '../../test/portfolioSiteDataMock';
import { Resume } from './Resume';

jest.mock('../../services/portfolio/siteData', () => mockPortfolioSiteData());

describe('Resume', () => {
  it('renders the resume in the route and prints only the document', () => {
    render(
      <MemoryRouter initialEntries={[resumePaths.resume]}>
        <TranslationProvider>
          <Routes>
            <Route path={resumePaths.resume} element={<Resume />} />
          </Routes>
        </TranslationProvider>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Fixture Person',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByTitle('Resume')).not.toBeInTheDocument();

    const print = jest.spyOn(window, 'print').mockImplementation(() => {});
    fireEvent.click(
      screen.getByRole('button', { name: /print \/ save as pdf/i }),
    );

    expect(print).toHaveBeenCalledTimes(1);
  });
});
