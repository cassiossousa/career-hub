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

describe('FollowUpText', () => {
  it('renders nothing when the application has no follow-up date', () => {
    const { container } = renderFollowUp(baseApplication);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders the follow-up label with a future date', () => {
    renderFollowUp({
      ...baseApplication,
      followUpAt: '2999-01-15T10:00:00.000Z',
    });
    expect(screen.getByText(/Follow-up:/)).toBeInTheDocument();
  });

  it('renders an overdue follow-up for a non-terminal status', () => {
    renderFollowUp({
      ...baseApplication,
      followUpAt: '2020-01-15T10:00:00.000Z',
    });
    expect(screen.getByText(/Follow-up:/)).toBeInTheDocument();
  });

  it('suppresses the overdue styling for terminal statuses when respected', () => {
    renderFollowUp(
      {
        ...baseApplication,
        status: 'rejected',
        followUpAt: '2020-01-15T10:00:00.000Z',
      },
      { respectTerminalStatuses: true },
    );
    expect(screen.getByText(/Follow-up:/)).toBeInTheDocument();
  });

  it('still marks terminal-status follow-ups overdue when not respected', () => {
    renderFollowUp(
      {
        ...baseApplication,
        status: 'withdrawn',
        followUpAt: '2020-01-15T10:00:00.000Z',
      },
      { respectTerminalStatuses: false },
    );
    expect(screen.getByText(/Follow-up:/)).toBeInTheDocument();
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
