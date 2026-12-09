/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */

// jscpd:ignore-start - jest.mock must live in each spec file (hoisted per-module).
// runActions (imported by RunViews) talks to the extension runtime.
jest.mock('wxt/browser', () => ({
  browser: {
    runtime: {
      sendMessage: jest.fn(),
      openOptionsPage: jest.fn(),
    },
    tabs: { create: jest.fn() },
  },
}));

// jscpd:ignore-end

import { act } from 'react';
import type { ApplyRun } from '../../api/types';
import { makeApplyRun, renderIntoDom } from '../../testkit/specHelpers';
import { LoadingScreen, RunsView, SetupPrompt } from './RunViews';

afterEach(() => {
  document.body.innerHTML = '';
});

function renderRunsView(props: {
  runs?: ApplyRun[];
  error?: string | null;
  busy?: boolean;
  onAction?: jest.Mock;
}) {
  return renderIntoDom(
    <RunsView
      runs={props.runs ?? []}
      error={props.error ?? null}
      busy={props.busy ?? false}
      onRefresh={jest.fn()}
      onAction={props.onAction ?? jest.fn()}
    />,
  );
}

describe('LoadingScreen', () => {
  it('renders a progress indicator', () => {
    const { container, unmount } = renderIntoDom(<LoadingScreen />);
    expect(container.querySelector('[role="progressbar"]')).not.toBeNull();
    unmount();
  });
});

describe('SetupPrompt', () => {
  it('shows the connect prompt and an settings button', () => {
    const { container, unmount } = renderIntoDom(<SetupPrompt />);
    expect(container.textContent).toContain('Almost Apply');
    expect(container.textContent).toContain('Connect to your job tracker');
    expect(
      [...container.querySelectorAll('button')].some(
        (b) => b.textContent === 'Open settings',
      ),
    ).toBe(true);
    unmount();
  });
});

describe('RunsView', () => {
  it('shows the empty state when there are no runs', () => {
    const { container, unmount } = renderRunsView({});
    expect(container.textContent).toContain('No runs awaiting fill.');
    unmount();
  });

  it('renders run cards with status actions and forwards clicks', () => {
    const onAction = jest.fn();
    const { container, unmount } = renderRunsView({
      runs: [makeApplyRun({ id: 5, status: 'awaiting_fill' })],
      onAction,
    });
    expect(container.textContent).toContain('awaiting_fill');
    expect(container.textContent).toContain('#5 | solides');
    const claim = [...container.querySelectorAll('button')].find(
      (b) => b.textContent === 'Start fill',
    );
    expect(claim).toBeDefined();
    act(() => {
      claim?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onAction).toHaveBeenCalledWith(5, 'claim');
    unmount();
  });

  it('shows the error alert and disables actions while busy', () => {
    const { container, unmount } = renderRunsView({
      runs: [makeApplyRun({ status: 'filled' })],
      error: 'list failed',
      busy: true,
    });
    expect(container.textContent).toContain('list failed');
    const buttons = [...container.querySelectorAll('button')];
    expect(buttons.length).toBeGreaterThan(0);
    expect(buttons.every((b) => b.disabled)).toBe(true);
    unmount();
  });

  it('shows the filling hint for filling runs', () => {
    const { container, unmount } = renderRunsView({
      runs: [makeApplyRun({ status: 'filling' })],
    });
    expect(container.textContent).toContain('Extension is filling');
    unmount();
  });
});
