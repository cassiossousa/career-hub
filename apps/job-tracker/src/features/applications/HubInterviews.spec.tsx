import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Application } from '../../services/types/application';
import { renderWithProviders } from '../../test/TestUtils';
import { HubInterviews } from './HubInterviews';

const application: Application = {
  id: 1,
  jobId: 1,
  portfolioId: 1,
  status: 'interview',
  notes: null,
  appliedAt: '2025-01-10',
  followUpAt: null,
  tags: [],
  statusChangedAt: '2025-01-10T10:00:00.000Z',
  createdAt: '2025-01-09T10:00:00.000Z',
};

const emptyApplication: Application = { ...application, id: 2 };
const multiInterviewApplication: Application = { ...application, id: 5 };

describe('HubInterviews', () => {
  it('lists seeded interviews with mode and outcome chips', async () => {
    renderWithProviders(<HubInterviews application={application} />);
    expect(await screen.findByText(/Screening/)).toBeInTheDocument();
    expect(screen.getByText('Video call')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
  }, 30000);

  it('sorts multiple interviews by scheduled date', async () => {
    renderWithProviders(
      <HubInterviews application={multiInterviewApplication} />,
    );
    const recruiterScreen = await screen.findByText(/Recruiter screen/);
    const finalRound = await screen.findByText(/Final round/);
    expect(
      recruiterScreen.compareDocumentPosition(finalRound) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  }, 30000);

  it('shows the empty state when the application has no interviews', async () => {
    renderWithProviders(<HubInterviews application={emptyApplication} />);
    expect(
      await screen.findByText('No interviews scheduled yet.'),
    ).toBeInTheDocument();
  }, 30000);

  it('reveals the create form when Add is clicked', async () => {
    const user = userEvent.setup();
    renderWithProviders(<HubInterviews application={emptyApplication} />);
    await screen.findByText('No interviews scheduled yet.');
    await user.click(
      screen.getByRole('button', { name: 'Schedule interview' }),
    );
    expect(await screen.findByLabelText('Date & time')).toBeInTheDocument();
  }, 30000);
});
