import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { routePaths } from '../../app/routePaths';
import { apiClient } from '../../services/api/client';
import { applyRunResponseSchema } from '../../services/api/schemas/applySchemas';
import {
  DEMO_EMAIL,
  markSubmitted,
  mockClipboard,
  renderReadyRun,
  renderReview,
  writeText,
} from './ApplyRunReviewFixture';

beforeEach(() => {
  writeText.mockClear();
});

describe('ApplyRunReview actions', () => {
  it('shows the generic checklist notice when the form is not inspectable', async () => {
    // Application 10 is saved and its job URL matches no known ATS host, so
    // the mock worker drains the run with the generic template (ADR 0037).
    const response = await apiClient.post('/api/applications/10/apply');
    const run = applyRunResponseSchema.parse(response.data);

    renderReview(routePaths.applyRun(String(run.id)));

    expect(await screen.findByText(/generic checklist/i)).toBeInTheDocument();
    expect(await screen.findByDisplayValue('Ada Lovelace')).toBeInTheDocument();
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
    expect(screen.queryAllByRole('button', { name: /^reject$/i })).toHaveLength(
      0,
    );
  });

  it('offers retry and manual fill for needs_human runs', async () => {
    renderReview(routePaths.applyRun('3'));
    expect(await screen.findByText(/captcha required/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
    const manualLink = await screen.findByRole('link', {
      name: /fill manually/i,
    });
    expect(manualLink).toHaveAttribute('href', expect.any(String));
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
    ).toHaveAttribute('href', expect.stringMatching(/^https?:\/\//));
  });

  it('offers extension fill on needs_human runs via the review fallback', async () => {
    const user = userEvent.setup();
    renderReview(routePaths.applyRun('3'));
    await screen.findByText(/captcha required/i);

    await user.click(
      screen.getByRole('button', { name: /fill with extension/i }),
    );

    await waitFor(() => {
      expect(screen.getByText('Awaiting extension')).toBeInTheDocument();
    });
  });

  it('claims the run through the extension bridge when available', async () => {
    const sendMessage = jest.fn().mockResolvedValue({ run: { id: 3 } });
    Object.defineProperty(globalThis, 'chrome', {
      value: { runtime: { sendMessage } },
      configurable: true,
      writable: true,
    });
    try {
      const user = userEvent.setup();
      renderReview(routePaths.applyRun('3'));
      await screen.findByText(/captcha required/i);

      await user.click(
        screen.getByRole('button', { name: /fill with extension/i }),
      );

      await waitFor(() => {
        expect(sendMessage).toHaveBeenCalledWith(
          expect.any(String),
          { type: 'aa:claim', runId: 3 },
        );
      });
    } finally {
      Reflect.deleteProperty(globalThis, 'chrome');
    }
  });

  it('surfaces an extension claim error', async () => {
    const sendMessage = jest
      .fn()
      .mockResolvedValue({ error: 'claim rejected by extension' });
    Object.defineProperty(globalThis, 'chrome', {
      value: { runtime: { sendMessage } },
      configurable: true,
      writable: true,
    });
    try {
      const user = userEvent.setup();
      renderReview(routePaths.applyRun('3'));
      await screen.findByText(/captcha required/i);

      await user.click(
        screen.getByRole('button', { name: /fill with extension/i }),
      );

      expect(
        await screen.findByText('claim rejected by extension'),
      ).toBeInTheDocument();
    } finally {
      Reflect.deleteProperty(globalThis, 'chrome');
    }
  });

  it('disables the button while the extension claim is pending', async () => {
    let resolveMessage: (value: unknown) => void = () => {};
    const sendMessage = jest.fn().mockReturnValue(
      new Promise((resolve) => {
        resolveMessage = resolve;
      }),
    );
    Object.defineProperty(globalThis, 'chrome', {
      value: { runtime: { sendMessage } },
      configurable: true,
      writable: true,
    });
    try {
      const user = userEvent.setup();
      renderReview(routePaths.applyRun('3'));
      await screen.findByText(/captcha required/i);

      const button = screen.getByRole('button', {
        name: /fill with extension/i,
      });
      await user.click(button);
      expect(button).toBeDisabled();

      resolveMessage({ run: { id: 3 } });
      await waitFor(() => {
        expect(button).toBeEnabled();
      });
    } finally {
      Reflect.deleteProperty(globalThis, 'chrome');
    }
  });

  it('marks a filled run as submitted', async () => {
    const user = userEvent.setup();
    renderReview(routePaths.applyRun('5'));

    expect(
      await screen.findByText('Filled - ready to submit'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/form is filled.*submit it yourself/i),
    ).toHaveTextContent(/submit it yourself/i);

    await markSubmitted(user);
  });

  it('shows not-found for an invalid id', () => {
    renderReview(routePaths.applyRun('abc'));
    expect(screen.getByText('Apply run not found.')).toBeInTheDocument();
    expect(
      screen.queryAllByRole('button', { name: /approve|reject/i }),
    ).toHaveLength(0);
  });
});
