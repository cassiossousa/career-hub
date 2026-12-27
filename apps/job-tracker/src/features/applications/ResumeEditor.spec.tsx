import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { apiClient } from '../../services/api/client';
import {
  expectErrorWithRetry,
  mockApiJson,
  renderWithProviders,
} from '../../test/TestUtils';
import { ResumeEditor } from './ResumeEditor';

const TAILORED_RESUME_TITLE = 'Tailored Resume';
const EDITED_NAME = 'Edited Name';
const EDITED_SUMMARY = 'Edited summary';
const SAVE_AT = '2024-01-01T00:00:00Z';

function renderEditor(route: string) {
  return renderWithProviders(
    <Routes>
      <Route path="/applications/:id" element={<ResumeEditor />} />
    </Routes>,
    { route },
  );
}

async function expandSections(
  user: ReturnType<typeof userEvent.setup>,
  names: string[],
) {
  for (const name of names) {
    await user.click(screen.getByRole('button', { name }));
  }
}

async function saveResume(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Save' }));
  expect(await screen.findByText('Saved')).toBeInTheDocument();
}

function expectVisibleValues(values: string[]) {
  for (const value of values) {
    expect(screen.getAllByText(value).length).toBeGreaterThan(0);
  }
}

describe('ResumeEditor', () => {
  it('seeds a new resume from the portfolio for a saved application', async () => {
    const user = userEvent.setup();
    renderEditor(routePaths.applicationDetail('3'));
    expect(await screen.findByText(TAILORED_RESUME_TITLE)).toBeInTheDocument();
    expect(
      screen.getByText(/pre-filled from your portfolio/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Junior Frontend Developer/)).toBeInTheDocument();

    await expandSections(user, ['Summary', 'Languages']);
    const summaryFields = await screen.findAllByLabelText(/summary/i);
    expect(summaryFields[0]).toHaveValue(
      'Frontend engineer with 8+ years building design systems and accessible React applications.',
    );
    expect(screen.getByDisplayValue('Portuguese')).toBeInTheDocument();
    expect(screen.getByDisplayValue('English')).toBeInTheDocument();
  });

  it('shows a live PDF preview of the resume document', async () => {
    renderEditor(routePaths.applicationDetail('3'));
    const preview = await screen.findByRole('complementary', {
      name: 'Preview',
    });
    expect(
      within(preview).getByRole('heading', { name: 'Ada Lovelace' }),
    ).toBeInTheDocument();
    expect(
      within(preview).getByRole('heading', { name: 'Experience' }),
    ).toBeInTheDocument();
    expect(
      within(preview).getByText('Frontend:').closest('li'),
    ).toHaveTextContent('Frontend: React, TypeScript');
    expect(
      within(preview).getByText(/Led migration to React/),
    ).toBeInTheDocument();
    expect(preview).toHaveTextContent('Frontend: React, TypeScript');
  });

  it('updates the preview as the document is edited', async () => {
    const user = userEvent.setup();
    renderEditor(routePaths.applicationDetail('3'));
    const preview = await screen.findByRole('complementary', {
      name: 'Preview',
    });
    await user.click(screen.getByRole('button', { name: 'Summary' }));
    const summaryFields = await screen.findAllByLabelText(/summary/i);
    const docSummary = summaryFields[0];
    if (!docSummary) throw new Error('expected summary field');
    fireEvent.change(docSummary, { target: { value: 'Brand new summary' } });
    expect(within(preview).getByText('Brand new summary')).toBeInTheDocument();
    expect(preview).toHaveTextContent('Brand new summary');
  });

  it('edits seeded fields across sections and saves', async () => {
    const user = userEvent.setup();
    renderEditor(routePaths.applicationDetail('3'));
    await screen.findByText(TAILORED_RESUME_TITLE);
    await expandSections(user, ['Summary', 'Experience', 'Projects']);

    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: EDITED_NAME },
    });
    const summaryFields = screen.getAllByLabelText(/summary/i);
    const docSummary = summaryFields[0];
    if (!docSummary) throw new Error('expected summary field');
    fireEvent.change(docSummary, { target: { value: EDITED_SUMMARY } });
    fireEvent.change(screen.getByLabelText(/company/i), {
      target: { value: 'Edited Corp' },
    });
    fireEvent.change(screen.getByLabelText(/slug/i), {
      target: { value: 'edited-slug' },
    });
    fireEvent.change(screen.getByLabelText(/^title/i), {
      target: { value: 'Edited Project' },
    });

    await saveResume(user);
  }, 60000);

  it('adds education entries and saves', async () => {
    const user = userEvent.setup();
    renderEditor(routePaths.applicationDetail('3'));
    await screen.findByText(TAILORED_RESUME_TITLE);
    await expandSections(user, ['Education']);

    await user.click(screen.getByRole('button', { name: /add education/i }));
    fireEvent.change(screen.getByLabelText(/institution/i), {
      target: { value: 'MIT' },
    });
    fireEvent.change(screen.getByLabelText(/degree/i), {
      target: { value: 'BSc' },
    });

    expectVisibleValues(['MIT', 'BSc']);

    await saveResume(user);
  }, 60000);

  it('adds certification and language entries and saves', async () => {
    const user = userEvent.setup();
    renderEditor(routePaths.applicationDetail('3'));
    await screen.findByText(TAILORED_RESUME_TITLE);
    await expandSections(user, ['Certifications', 'Languages']);

    await user.click(
      screen.getByRole('button', { name: /add certification/i }),
    );
    fireEvent.change(screen.getByLabelText(/^name/i), {
      target: { value: 'AWS SA' },
    });
    await user.click(screen.getByRole('button', { name: /add language/i }));
    const languageFields = screen.getAllByLabelText(/^language/i);
    const newLanguageField = languageFields.at(-1);
    if (!newLanguageField) throw new Error('expected new language field');
    fireEvent.change(newLanguageField, {
      target: { value: 'Spanish' },
    });

    expectVisibleValues(['AWS SA', 'Spanish']);

    await saveResume(user);
  }, 60000);
});

describe('ResumeEditor header', () => {
  it('falls back to the job id when the job summary is unavailable', async () => {
    mockApiJson('get', '/api/jobs', { jobs: [], total: 0 });
    renderEditor(routePaths.applicationDetail('3'));
    expect(await screen.findByText('Job #3')).toBeInTheDocument();
  }, 30000);

  it('omits the page header when embedded', async () => {
    renderWithProviders(
      <Routes>
        <Route
          path="/applications/:id"
          element={<ResumeEditor embedded />}
        />
      </Routes>,
      { route: routePaths.applicationDetail('3') },
    );
    await screen.findByRole('heading', { name: 'Match Analysis' });
    expect(screen.queryAllByRole('heading', { level: 1 })).toHaveLength(0);
  }, 30000);
});

describe('ResumeEditor locked and error states', () => {
  it('shows the locked state for a submitted application resume', async () => {
    renderEditor(routePaths.applicationDetail('1'));
    expect(
      await screen.findByText(/already been submitted/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute(
      'disabled',
    );
  });

  it('shows the locked error when saving a now-locked resume', async () => {
    const user = userEvent.setup();
    renderEditor(routePaths.applicationDetail('3'));
    const saveButton = await screen.findByRole('button', { name: 'Save' });
    await apiClient.patch('/api/applications/3', { status: 'applied' });
    await user.click(saveButton);
    const alerts = await screen.findAllByRole('alert');
    expect(
      alerts.some((alert) =>
        /can no longer be edited/i.test(alert.textContent),
      ),
    ).toBe(true);
  });

  it('falls back to empty basics when the portfolio has no documents', async () => {
    mockApiJson(
      'get',
      '/api/portfolio',
      {
        id: 1,
        filters: { levels: [], areas: [], locations: [], remoteOnly: false },
        documents: {},
        createdAt: SAVE_AT,
        updatedAt: SAVE_AT,
      },
      200,
    );
    renderEditor(routePaths.applicationDetail('3'));
    expect(await screen.findByText(TAILORED_RESUME_TITLE)).toBeInTheDocument();
    const user = userEvent.setup();
    await expandSections(user, ['Summary']);
    const summaryFields = await screen.findAllByLabelText(/summary/i);
    expect(summaryFields[0]).toHaveValue('');
  });

  it('shows not-found for an invalid id', () => {
    renderEditor(routePaths.applicationDetail('abc'));
    expect(screen.getByText('Page not found.')).toBeInTheDocument();
    expect(screen.queryAllByRole('button', { name: 'Save' })).toHaveLength(0);
  });

  it('shows an error state when loading fails', async () => {
    mockApiJson(
      'get',
      '/api/applications/3',
      { error: { code: 'UPSTREAM', message: 'Application unavailable' } },
      500,
    );
    renderEditor(routePaths.applicationDetail('3'));
    await expectErrorWithRetry('Application unavailable');
  });
});

describe('ResumeEditor match score', () => {
  it('shows the ATS match score for the application resume', async () => {
    renderEditor(routePaths.applicationDetail('3'));
    expect(
      await screen.findByRole('heading', { name: 'Match Analysis' }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Hybrid: \d+%/)).toBeInTheDocument();
  });
});

describe('ResumeEditor save skill groups', () => {
  it('adopts the derived skill groups returned by the save', async () => {
    mockApiJson('put', '/api/applications/3/resume', {
      id: 10,
      applicationId: 3,
      locale: 'en',
      summary: EDITED_SUMMARY,
      basics: { fullName: EDITED_NAME, links: [] },
      skillGroups: [{ category: 'frontend', items: ['Vue'] }],
      submittedAt: null,
      createdAt: SAVE_AT,
      updatedAt: SAVE_AT,
    });
    const user = userEvent.setup();
    renderEditor(routePaths.applicationDetail('3'));
    await screen.findByText(TAILORED_RESUME_TITLE);
    await expandSections(user, ['Summary']);
    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: EDITED_NAME },
    });
    await saveResume(user);
    const preview = await screen.findByRole('complementary', {
      name: 'Preview',
    });
    expect(
      within(preview).getByText('Frontend:').closest('li'),
    ).toHaveTextContent('Frontend: Vue');
  }, 60000);

  it('keeps draft skill groups when the save response omits them', async () => {
    mockApiJson('put', '/api/applications/3/resume', {
      id: 10,
      applicationId: 3,
      locale: 'en',
      summary: EDITED_SUMMARY,
      basics: { fullName: EDITED_NAME, links: [] },
      submittedAt: null,
      createdAt: SAVE_AT,
      updatedAt: SAVE_AT,
    });
    const user = userEvent.setup();
    renderEditor(routePaths.applicationDetail('3'));
    await screen.findByText(TAILORED_RESUME_TITLE);
    await expandSections(user, ['Summary']);
    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: EDITED_NAME },
    });
    await saveResume(user);
    const preview = await screen.findByRole('complementary', {
      name: 'Preview',
    });
    expect(
      within(preview).getByText('Frontend:').closest('li'),
    ).toHaveTextContent('Frontend: React, TypeScript');
  }, 60000);
});
