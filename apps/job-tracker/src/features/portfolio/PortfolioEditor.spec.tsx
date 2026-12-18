import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  expectErrorWithRetry,
  mockApiJson,
  renderWithProviders,
} from '../../test/TestUtils';
import { PortfolioEditor } from './PortfolioEditor';

const UPDATED_NAME = 'Updated Name';

async function findEnabledSaveButton() {
  const button = await screen.findByRole('button', {
    name: /save portfolio/i,
  });
  await waitFor(() => {
    expect(button).toBeEnabled();
  });
  return button;
}

describe('PortfolioEditor', () => {
  it('renders the portfolio basics form', async () => {
    renderWithProviders(<PortfolioEditor />);
    await waitFor(() => {
      expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/full name/i)).toHaveValue('Ada Lovelace');
    expect(screen.getByLabelText(/headline/i)).toHaveValue(
      'Senior Frontend Engineer',
    );
  });

  it('does not render a Skills section', async () => {
    renderWithProviders(<PortfolioEditor />);
    await screen.findByLabelText(/full name/i);
    expect(screen.queryAllByRole('button', { name: /^skills$/i })).toHaveLength(
      0,
    );
    expect(
      screen.queryAllByRole('button', { name: /skill groups/i }),
    ).toHaveLength(0);
  });

  it('shows entry counts on collapsed sections and no projects section', async () => {
    renderWithProviders(<PortfolioEditor />);
    await screen.findByLabelText(/full name/i);
    expect(
      screen.getByRole('button', { name: /experience \(1\)/i }),
    ).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByRole('button', { name: /^projects \(/i }),
    ).not.toBeInTheDocument();
  });

  it('renders the languages section with label fields for the document locale', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PortfolioEditor />);
    await screen.findByLabelText(/full name/i);
    await user.click(screen.getByRole('button', { name: /^languages \(/i }));
    // Seeded en document carries two languages; label overrides are scoped
    // to the document locale (en), not every UI locale.
    expect(
      (await screen.findAllByLabelText(/english name/i)).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByLabelText(/português name/i)).toBeNull();
    expect(
      screen.getAllByLabelText(/english proficiency/i).length,
    ).toBeGreaterThan(0);
  });

  it('shows the PDF preview in a Preview tab', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PortfolioEditor />);
    await screen.findByLabelText(/full name/i);
    await user.click(screen.getByRole('tab', { name: /preview/i }));
    expect(screen.getByRole('tab', { name: /preview/i })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(
      await screen.findByRole('heading', { name: 'Ada Lovelace' }),
    ).toBeInTheDocument();
    const skillItem = await screen.findByText('Frontend:');
    expect(skillItem.closest('li')).toHaveTextContent(
      'Frontend: React, TypeScript',
    );
    expect(screen.queryAllByText(/Backend:/)).toHaveLength(0);
  });

  it('opens the preview tab from the ?view=preview route', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PortfolioEditor />, {
      route: '/portfolio?view=preview',
    });
    expect(
      await screen.findByRole('tab', { name: /preview/i }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(
      await screen.findByRole('heading', { name: 'Ada Lovelace' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /^edit$/i }));
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /^edit$/i })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });
  });

  it('opens the pt-BR document from the ?locale=pt-BR route', async () => {
    renderWithProviders(<PortfolioEditor />, {
      route: '/portfolio?locale=pt-BR',
    });
    expect(
      await screen.findByDisplayValue('Engenheiro Frontend Sênior'),
    ).toHaveValue('Engenheiro Frontend Sênior');
  });
});

describe('PortfolioEditor locale and save states', () => {
  it('ignores an unknown ?locale= value and falls back to the UI locale', async () => {
    renderWithProviders(<PortfolioEditor />, {
      route: '/portfolio?locale=xx',
    });
    expect(
      await screen.findByDisplayValue('Senior Frontend Engineer'),
    ).toHaveValue('Senior Frontend Engineer');
  });

  it('updates the URL when switching the document locale', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PortfolioEditor />);
    await screen.findByLabelText(/full name/i);
    await user.click(
      screen.getByRole('combobox', { name: /document locale/i }),
    );
    await user.click(await screen.findByRole('option', { name: /português/i }));
    expect(
      await screen.findByDisplayValue('Engenheiro Frontend Sênior'),
    ).toHaveValue('Engenheiro Frontend Sênior');
  });

  it('saves edited basics and shows success feedback', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PortfolioEditor />);
    const nameInput = await screen.findByLabelText(/full name/i);
    await user.clear(nameInput);
    await user.type(nameInput, UPDATED_NAME);
    await user.click(await findEnabledSaveButton());
    await waitFor(() => {
      expect(screen.getByText('Saved')).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/full name/i)).toHaveValue(UPDATED_NAME);
  });

  it('shows a save error when the update fails', async () => {
    mockApiJson(
      'put',
      '/api/portfolio',
      { error: { code: 'UPSTREAM', message: 'Save failed' } },
      500,
    );
    renderWithProviders(<PortfolioEditor />);
    await screen.findByLabelText(/full name/i);
    await findEnabledSaveButton();
    const form = document.querySelector('form');
    if (!form) throw new Error('expected portfolio form element');
    fireEvent.submit(form);
    expect(await screen.findByText('Save failed')).toBeInTheDocument();
  }, 30000);

  it('shows an error state when loading fails', async () => {
    mockApiJson(
      'get',
      '/api/portfolio',
      { error: { code: 'UPSTREAM', message: 'Portfolio unavailable' } },
      500,
    );
    renderWithProviders(<PortfolioEditor />);
    await expectErrorWithRetry('Portfolio unavailable');
  });
});

describe('PortfolioEditor save feedback', () => {
  it('adopts the derived skill groups returned by the save', async () => {
    mockApiJson('put', '/api/portfolio', {
      id: 1,
      filters: { levels: [], areas: [], locations: [], remoteOnly: false },
      documents: {
        en: {
          basics: { fullName: UPDATED_NAME, links: [] },
          summary: '',
          experience: [],
          skillGroups: [{ category: 'frontend', items: ['Vue'] }],
          projects: [],
          languages: [],
        },
      },
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
    });
    const user = userEvent.setup();
    renderWithProviders(<PortfolioEditor />);
    const nameInput = await screen.findByLabelText(/full name/i);
    await user.clear(nameInput);
    await user.type(nameInput, UPDATED_NAME);
    await user.click(await findEnabledSaveButton());
    await waitFor(() => {
      expect(screen.getByText('Saved')).toBeInTheDocument();
    });
    await user.click(screen.getByRole('tab', { name: /preview/i }));
    const skillItem = await screen.findByText('Frontend:');
    expect(skillItem.closest('li')).toHaveTextContent('Frontend: Vue');
  }, 30000);

  it('keeps draft skill groups when the save response omits them', async () => {
    mockApiJson('put', '/api/portfolio', {
      id: 1,
      filters: { levels: [], areas: [], locations: [], remoteOnly: false },
      documents: {
        en: {
          basics: { fullName: UPDATED_NAME, links: [] },
          summary: '',
          experience: [],
          projects: [],
          languages: [],
        },
      },
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
    });
    const user = userEvent.setup();
    renderWithProviders(<PortfolioEditor />);
    const nameInput = await screen.findByLabelText(/full name/i);
    await user.clear(nameInput);
    await user.type(nameInput, UPDATED_NAME);
    await user.click(await findEnabledSaveButton());
    await waitFor(() => {
      expect(screen.getByText('Saved')).toBeInTheDocument();
    });
    await user.click(screen.getByRole('tab', { name: /preview/i }));
    const skillItem = await screen.findByText('Frontend:');
    expect(skillItem.closest('li')).toHaveTextContent(
      'Frontend: React, TypeScript',
    );
  }, 30000);

  it('edits all basics fields before saving', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PortfolioEditor />);
    const headline = await screen.findByLabelText(/headline/i);
    await user.clear(headline);
    await user.type(headline, 'Senior Engineer');
    fireEvent.change(screen.getByLabelText(/subtitle/i), {
      target: { value: 'Subtitle text' },
    });
    fireEvent.change(screen.getByLabelText(/location/i), {
      target: { value: 'São Paulo' },
    });
    await user.click(await findEnabledSaveButton());
    expect(await screen.findByText('Saved')).toBeInTheDocument();
  }, 30000);

  it('edits the summary text and saves', async () => {
    const user = userEvent.setup();
    renderWithProviders(<PortfolioEditor />);
    await screen.findByLabelText(/full name/i);
    await user.click(screen.getByRole('button', { name: 'Summary' }));
    const summaryField = await screen.findByLabelText('Summary');
    fireEvent.change(summaryField, { target: { value: 'New summary' } });
    await user.click(await findEnabledSaveButton());
    expect(await screen.findByText('Saved')).toBeInTheDocument();
  }, 30000);

  it('shows an error alert when skill group labels fail to load', async () => {
    mockApiJson(
      'get',
      '/api/skill-group-labels',
      { error: { code: 'UPSTREAM', message: 'Labels unavailable' } },
      500,
    );
    renderWithProviders(<PortfolioEditor />);
    await screen.findByLabelText(/full name/i);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Labels unavailable');
  }, 30000);
});
