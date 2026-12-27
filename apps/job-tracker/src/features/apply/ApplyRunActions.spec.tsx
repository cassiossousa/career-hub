import { screen } from '@testing-library/react';
import { seedApplyRuns } from '../../mocks/seeds/seedApplyRuns';
import type { ApplyRun } from '../../services/types/applyRun';
import { renderWithProviders } from '../../test/TestUtils';
import { ApplyRunActions } from './ApplyRunActions';

function firstSeedRun(): ApplyRun {
  const run = seedApplyRuns[0];
  if (run === undefined) throw new Error('seedApplyRuns is empty');
  return run;
}

const baseRun = firstSeedRun();

function renderActions(
  status: ApplyRun['status'],
  extensionAvailable: boolean,
  overrides: Partial<Parameters<typeof ApplyRunActions>[0]> = {},
) {
  const run: ApplyRun = { ...baseRun, status };
  return renderWithProviders(
    <ApplyRunActions
      run={run}
      editable={false}
      reviewable={status === 'ready_for_review'}
      retryable={false}
      dirty={false}
      pending={false}
      manualUrl={undefined}
      redraftDisabled={false}
      extensionAvailable={extensionAvailable}
      onSave={jest.fn()}
      onApprove={jest.fn()}
      onMarkSubmitted={jest.fn()}
      onReject={jest.fn()}
      onRetry={jest.fn()}
      onRedraft={jest.fn()}
      onFillWithExtension={jest.fn()}
      {...overrides}
    />,
  );
}

describe('ApplyRunActions', () => {
  it('offers direct extension fill for queued runs when the bridge exists', () => {
    renderActions('queued', true);
    expect(
      screen.getByRole('button', { name: /fill with extension/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/hands this run to the almost apply/i),
    ).toBeInTheDocument();
  });

  it('shows the install hint instead for queued runs without the bridge', () => {
    renderActions('queued', false);
    expect(
      screen.queryByRole('button', { name: /fill with extension/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/install the almost apply browser extension/i),
    ).toBeInTheDocument();
  });

  it.each([
    ['awaiting_fill', /waiting for the almost apply extension/i],
    ['filling', /extension is filling the application form/i],
    ['filled', /form is filled.*submit it yourself/i],
    ['approved', /submit the application on the employer site/i],
  ] as const)('shows the %s hint', (status, pattern) => {
    renderActions(status, false);
    expect(screen.getByText(pattern)).toBeInTheDocument();
  });

  it('keeps the review fallback for ready_for_review without the bridge', () => {
    renderActions('ready_for_review', false);
    expect(
      screen.getByRole('button', { name: /fill with extension/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /^approve$/i }),
    ).toBeInTheDocument();
  });

  it.each(['ready_for_review', 'needs_human', 'awaiting_fill'] as const)(
    'links to the local apply-agent for %s runs',
    (status) => {
      renderActions(status, false);
      const link = screen.getByRole('link', { name: /fill with agent/i });
      expect(link).toHaveAttribute(
        'href',
        `http://127.0.0.1:4783/runs/${baseRun.id}`,
      );
      expect(link).toHaveAttribute('target', '_blank');
      expect(
        screen.getByText(/local apply-agent.*npm run agent/i),
      ).toBeInTheDocument();
    },
  );

  it.each([
    'queued',
    'inspecting',
    'filling',
    'filled',
    'approved',
    'submitted',
    'failed',
    'skipped',
  ] as const)('hides the apply-agent link for %s runs', (status) => {
    renderActions(status, false);
    expect(
      screen.queryByRole('link', { name: /fill with agent/i }),
    ).not.toBeInTheDocument();
  });
});
