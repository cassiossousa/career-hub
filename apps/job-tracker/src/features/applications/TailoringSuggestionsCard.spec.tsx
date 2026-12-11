import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ResumeDocument } from '../../services/types/resume';
import { renderWithProviders } from '../../test/TestUtils';
import { TailoringSuggestionsCard } from './TailoringSuggestionsCard';

function renderCard(
  applicationId: number,
  canTailor: boolean,
  onUseDraft: (document: ResumeDocument) => void = () => undefined,
) {
  return renderWithProviders(
    <TailoringSuggestionsCard
      applicationId={applicationId}
      canTailor={canTailor}
      onUseDraft={onUseDraft}
    />,
  );
}

describe('TailoringSuggestionsCard', () => {
  it('renders deterministic guidance for the application match', async () => {
    const { container } = renderCard(1, false);
    expect(
      await screen.findByRole('heading', { name: 'Tailoring suggestions' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('Review the draft before submitting'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Keep dates, employers and facts unchanged'),
    ).toBeInTheDocument();
    expect(container.textContent).toContain(
      'Keep dates, employers and facts unchanged',
    );
  });

  it('hides the tailor button when the application has no resume', () => {
    renderCard(1, false);
    expect(
      screen.queryByRole('button', { name: /AI-tailored draft/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Tailoring suggestions' }),
    ).toHaveTextContent('Tailoring suggestions');
  });

  it('previews an AI draft and loads it into the editor', async () => {
    const user = userEvent.setup();
    const onUseDraft = jest.fn<undefined, [ResumeDocument]>();
    renderCard(10, true, onUseDraft);

    await user.click(
      await screen.findByRole('button', { name: /AI-tailored draft/ }),
    );
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(
      screen.getByText('Draft passed fabrication checks'),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Load draft into editor' }),
    );
    await waitFor(() => {
      expect(onUseDraft).toHaveBeenCalledTimes(1);
    });
    const document = onUseDraft.mock.calls[0]?.[0];
    expect(document?.locale).toBe('pt-BR');
    expect(document?.schemaVersion).toBe(1);
  });

  it('surfaces an error when tailoring is unavailable', async () => {
    const user = userEvent.setup();
    renderCard(3, true);
    await user.click(
      await screen.findByRole('button', { name: /AI-tailored draft/ }),
    );
    const alert = await screen.findByRole('alert');
    expect(alert.textContent?.length).toBeGreaterThan(0);
  });
});
