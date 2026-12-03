import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { apiClient } from '../../services/api/client';
import { applyRunResponseSchema } from '../../services/api/schemas';
import { renderWithProviders } from '../../test/TestUtils';
import { ApplyRunReview } from './ApplyRunReview';

function renderReview(route: string) {
  return renderWithProviders(
    <Routes>
      <Route path="/apply/:id" element={<ApplyRunReview />} />
    </Routes>,
    { route },
  );
}

type User = ReturnType<typeof userEvent.setup>;
const DEMO_EMAIL = 'cassio@example.com';

/** Renders run 1 (ready_for_review) and waits for its answers to load. */
async function renderReadyRun(): Promise<User> {
  const user = userEvent.setup();
  renderReview(routePaths.applyRun('1'));
  await screen.findByDisplayValue(DEMO_EMAIL);
  return user;
}

async function markSubmitted(user: User): Promise<void> {
  await user.click(screen.getByRole('button', { name: /mark as submitted/i }));
  await waitFor(() => {
    expect(screen.getByText('Submitted')).toBeInTheDocument();
  });
}

async function replaceEmail(user: User, value: string): Promise<void> {
  const emailInput = await screen.findByDisplayValue(DEMO_EMAIL);
  await user.clear(emailInput);
  await user.type(emailInput, value);
}

async function expectMotivationRegenerated(): Promise<void> {
  await waitFor(() => {
    expect(
      screen.queryByDisplayValue(/Waymark's focus/),
    ).not.toBeInTheDocument();
  });
  expect(
    await screen.findByDisplayValue(
      /excited about this opportunity|aligns closely|strong fit/i,
    ),
  ).toBeInTheDocument();
}

const writeText = jest.fn().mockResolvedValue(undefined);

// userEvent.setup() swaps navigator.clipboard for its own stub - re-mock
// after setup so assertions see our spy.
function mockClipboard(): void {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
  writeText.mockClear();
}

beforeEach(() => {
  writeText.mockClear();
});

describe('ApplyRunReview', () => {
  it('renders the extracted form fields with proposed answers', async () => {
    renderReview(routePaths.applyRun('1'));
    expect(
      await screen.findByRole('heading', { name: 'Apply run review' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Personal information')).toBeInTheDocument();
    expect(screen.getByText('Eligibility')).toBeInTheDocument();
    expect(screen.getByDisplayValue(DEMO_EMAIL)).toBeInTheDocument();
    expect(screen.getAllByText('Fact | 100%').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /^approve$/i })).toBeEnabled();
  });

  it('shows tailoring suggestions from the match score', async () => {
    renderReview(routePaths.applyRun('1'));
    expect(
      await screen.findByRole('heading', { name: 'Tailoring suggestions' }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Match score: \d+%/)).toBeInTheDocument();
  });

  it('hides tailoring suggestions on terminal runs', async () => {
    renderReview(routePaths.applyRun('2'));
    await screen.findByRole('heading', { name: 'Apply run review' });
    expect(
      screen.queryByRole('heading', { name: 'Tailoring suggestions' }),
    ).not.toBeInTheDocument();
  });

  it('shows artifact previews', async () => {
    renderReview(routePaths.applyRun('1'));
    expect(
      await screen.findByRole('button', { name: 'resume.txt' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'cover_letter.txt' }),
    ).toBeInTheDocument();
  });

  it('edits an answer then approves', async () => {
    const user = userEvent.setup();
    renderReview(routePaths.applyRun('1'));
    await replaceEmail(user, 'new@example.com');

    await user.click(screen.getByRole('button', { name: /save answers/i }));

    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: /save answers/i }),
      ).toBeDisabled();
    });

    await user.click(screen.getByRole('button', { name: /^approve$/i }));
    // Approving parks the run - submission stays manual.
    await waitFor(() => {
      expect(screen.getByText('Approved')).toBeInTheDocument();
    });
    expect(
      screen.getByRole('button', { name: /mark as submitted/i }),
    ).toBeEnabled();
    expect(
      screen.getByRole('link', { name: /fill manually/i }),
    ).toBeInTheDocument();

    await markSubmitted(user);
  }, 30000);

  it('regenerates AI-drafted answers', async () => {
    const user = userEvent.setup();
    renderReview(routePaths.applyRun('1'));
    expect(
      await screen.findByDisplayValue(/Waymark's focus/),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /regenerate ai drafts/i }),
    );

    await expectMotivationRegenerated();
  });

  it('regenerates a single AI answer without losing unsaved edits', async () => {
    const user = userEvent.setup();
    renderReview(routePaths.applyRun('1'));
    await replaceEmail(user, 'draft@example.com');

    await user.click(
      screen.getByRole('button', { name: /regenerate this answer/i }),
    );

    await expectMotivationRegenerated();
    expect(screen.getByDisplayValue('draft@example.com')).toBeInTheDocument();
  });
});

describe('ApplyRunReview actions', () => {
  it('shows the generic checklist notice when the form is not inspectable', async () => {
    // Application 10 is saved and its job URL matches no known ATS host, so
    // the mock worker drains the run with the generic template (ADR 0037).
    const response = await apiClient.post('/api/applications/10/apply');
    const run = applyRunResponseSchema.parse(response.data);

    renderReview(`/apply/${run.id}`);

    expect(await screen.findByText(/generic checklist/i)).toBeInTheDocument();
    expect(await screen.findByDisplayValue('Cassio Sousa')).toBeInTheDocument();
  }, 15000);

  it('copies an answer to the clipboard', async () => {
    const user = userEvent.setup();
    mockClipboard();
    renderReview(routePaths.applyRun('1'));
    await screen.findByDisplayValue(DEMO_EMAIL);

    await user.click(screen.getByRole('button', { name: /copy: email/i }));

    expect(writeText).toHaveBeenCalledWith(DEMO_EMAIL);
  });

  it('copies artifact text from the preview dialog', async () => {
    const user = userEvent.setup();
    mockClipboard();
    renderReview(routePaths.applyRun('1'));
    await user.click(await screen.findByRole('button', { name: 'resume.txt' }));

    const copyButton = await screen.findByRole('button', { name: /^copy$/i });
    await waitFor(() => {
      expect(copyButton).toBeEnabled();
    });
    await user.click(copyButton);

    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining('Senior Frontend Engineer'),
    );
  });

  it('rejects a run', async () => {
    const user = await renderReadyRun();

    await user.click(screen.getByRole('button', { name: /^reject$/i }));
    await waitFor(() => {
      expect(screen.getByText('Skipped')).toBeInTheDocument();
    });
  });

  it('offers retry and manual fill for needs_human runs', async () => {
    renderReview(routePaths.applyRun('3'));
    expect(await screen.findByText(/captcha required/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
    expect(
      await screen.findByRole('link', { name: /fill manually/i }),
    ).toBeInTheDocument();
  });

  it('hands a ready run to the extension and shows the awaiting state', async () => {
    const user = await renderReadyRun();

    await user.click(
      screen.getByRole('button', { name: /fill with extension/i }),
    );

    await waitFor(() => {
      expect(screen.getByText('Awaiting extension')).toBeInTheDocument();
    });
    expect(
      screen.getByText(/waiting for the almost apply extension/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /open application/i }),
    ).toBeInTheDocument();
  });

  it('marks a filled run as submitted', async () => {
    const user = userEvent.setup();
    renderReview(routePaths.applyRun('5'));

    expect(
      await screen.findByText('Filled - ready to submit'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/form is filled.*submit it yourself/i),
    ).toBeInTheDocument();

    await markSubmitted(user);
  });

  it('shows not-found for an invalid id', () => {
    renderReview('/apply/abc');
    expect(screen.getByText('Apply run not found.')).toBeInTheDocument();
  });
});
