import { screen } from '@testing-library/react';
import type { Application } from '../../services/types/application';
import { renderWithProviders } from '../../test/TestUtils';
import { FollowUpText } from './FollowUpText';

const baseApplication: Application = {
  id: 1,
  jobId: 1,
  portfolioId: 1,
  status: 'applied',
  notes: null,
  appliedAt: '2025-01-10',
  followUpAt: null,
  tags: [],
  statusChangedAt: '2025-01-10T10:00:00.000Z',
  createdAt: '2025-01-09T10:00:00.000Z',
};

function renderFollowUp(
  application: Application,
  props?: { respectTerminalStatuses?: boolean; includeTime?: boolean },
) {
  return renderWithProviders(
    <FollowUpText
      application={application}
      variant="body2"
      respectTerminalStatuses={props?.respectTerminalStatuses ?? true}
      includeTime={props?.includeTime ?? false}
    />,
  );
}

function renderedClassName(
  application: Application,
  props?: { respectTerminalStatuses?: boolean },
) {
  const view = renderFollowUp(application, props);
  const className = screen.getByText(/Follow-up:/).getAttribute('class');
  view.unmount();
  return className;
}

const OVERDUE = { followUpAt: '2020-01-15T10:00:00.000Z' };

describe('FollowUpText', () => {
  it('renders nothing when the application has no follow-up date', () => {
    const { container } = renderFollowUp(baseApplication);
    expect(container).toBeEmptyDOMElement();
    expect(container.innerHTML).toBe('');
  });

  it('renders the follow-up label with a future date', () => {
    renderFollowUp({
      ...baseApplication,
      followUpAt: '2999-01-15T10:00:00.000Z',
    });
    expect(screen.getByText(/Follow-up:/)).toHaveTextContent('2999');
  });

  it('renders an overdue follow-up for a non-terminal status', () => {
    renderFollowUp({
      ...baseApplication,
      followUpAt: '2020-01-15T10:00:00.000Z',
    });
    expect(screen.getByText(/Follow-up:/)).toHaveTextContent('2020');
  });

  it('suppresses the overdue styling for terminal statuses when respected', () => {
    const terminalClass = renderedClassName(
      { ...baseApplication, status: 'rejected', ...OVERDUE },
      { respectTerminalStatuses: true },
    );
    const overdueClass = renderedClassName({
      ...baseApplication,
      ...OVERDUE,
    });
    expect(terminalClass).not.toBe(overdueClass);
  });

  it('still marks terminal-status follow-ups overdue when not respected', () => {
    const terminalClass = renderedClassName(
      { ...baseApplication, status: 'withdrawn', ...OVERDUE },
      { respectTerminalStatuses: false },
    );
    const overdueClass = renderedClassName({
      ...baseApplication,
      ...OVERDUE,
    });
    expect(terminalClass).toBe(overdueClass);
    renderFollowUp({ ...baseApplication, ...OVERDUE });
    expect(screen.getByText(/Follow-up:/)).toHaveTextContent('2020');
  });

  it('includes the time when includeTime is set', () => {
    renderFollowUp(
      {
        ...baseApplication,
        followUpAt: '2999-01-15T10:30:00.000Z',
      },
      { includeTime: true },
    );
    const label = screen.getByText(/Follow-up:/);
    expect(label.textContent).toMatch(/\d{1,2}:\d{2}/);
  });
});
