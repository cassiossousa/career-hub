import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { routePaths } from '../../app/routePaths';
import {
  DEMO_EMAIL,
  expectMotivationRegenerated,
  markSubmitted,
  renderReview,
  replaceEmail,
} from './ApplyRunReviewFixture';

describe('ApplyRunReview', () => {
  it('renders the extracted form fields with proposed answers', async () => {
    renderReview(routePaths.applyRun('1'));
    expect(
      await screen.findByRole('heading', { name: 'Apply run review' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Application form' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Personal information')).toBeInTheDocument();
    expect(screen.getByText('Eligibility')).toBeInTheDocument();
    expect(screen.getByDisplayValue(DEMO_EMAIL)).toBeInTheDocument();
    expect(screen.getAllByText('Fact | 100%').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /^approve$/i })).toBeEnabled();
  });

  it('identifies the job and company in the header', async () => {
    renderReview(routePaths.applyRun('1'));
    await screen.findByRole('heading', { name: 'Apply run review' });
    expect(
      await screen.findByText('Junior Frontend Developer'),
    ).toBeInTheDocument();
    expect(screen.getByText('Waymark')).toBeInTheDocument();
  });

  it('shows tailoring suggestions from the match score', async () => {
    const { container } = renderReview(routePaths.applyRun('1'));
    expect(
      await screen.findByRole('heading', { name: 'Tailoring suggestions' }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Match score: \d+%/)).toBeInTheDocument();
    expect(container).toHaveTextContent(/Match score: \d+%/);
  });

  it('hides tailoring suggestions on terminal runs', async () => {
    renderReview(routePaths.applyRun('2'));
    const heading = await screen.findByRole('heading', {
      name: 'Apply run review',
    });
    expect(heading).toHaveTextContent('Apply run review');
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
    expect(screen.getAllByRole('button', { name: /\.txt$/ })).toHaveLength(2);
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
      screen.getByRole('link', { name: /open application/i }),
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
    const regenerated = await screen.findByDisplayValue(
      /excited about this opportunity|aligns closely|strong fit/i,
    );
    expect((regenerated as HTMLTextAreaElement).value).toMatch(
      /excited about this opportunity|aligns closely|strong fit/i,
    );
  });

  it('regenerates a single AI answer without losing unsaved edits', async () => {
    const user = userEvent.setup();
    renderReview(routePaths.applyRun('1'));
    await replaceEmail(user, 'draft@example.com');

    await user.click(
      screen.getByRole('button', { name: /regenerate this answer/i }),
    );

    await expectMotivationRegenerated();
    expect(screen.getByDisplayValue('draft@example.com')).toHaveValue(
      'draft@example.com',
    );
  });
});
