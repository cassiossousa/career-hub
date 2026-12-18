import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { routePaths as resumePaths } from '../../app/routePaths';
import { TranslationProvider } from '../../i18n/Provider';
import {
  installSiteDataSpecLifecycle,
  mockFetch,
} from '../../test/siteDataFixture';
import { Resume } from './Resume';

installSiteDataSpecLifecycle();

describe('Resume', () => {
  it('renders the resume in the route and prints only the document', async () => {
    mockFetch();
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
      await screen.findByRole('heading', {
        level: 2,
        name: 'Fixture Person',
      }),
    ).toHaveTextContent('Fixture Person');
    expect(screen.queryByTitle('Resume')).not.toBeInTheDocument();

    const print = jest.spyOn(window, 'print').mockImplementation(() => {});
    fireEvent.click(
      screen.getByRole('button', { name: /print \/ save as pdf/i }),
    );

    expect(print).toHaveBeenCalledTimes(1);
  });

  it('offers PDF and print output modes with PDF selected by default', async () => {
    mockFetch();
    render(
      <MemoryRouter initialEntries={[resumePaths.resume]}>
        <TranslationProvider>
          <Routes>
            <Route path={resumePaths.resume} element={<Resume />} />
          </Routes>
        </TranslationProvider>
      </MemoryRouter>,
    );

    await screen.findByRole('heading', {
      level: 2,
      name: 'Fixture Person',
    });

    expect(screen.getByRole('group', { name: 'Output' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'PDF' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Print' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });
});
