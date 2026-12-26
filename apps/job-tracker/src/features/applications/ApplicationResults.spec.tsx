import { screen } from '@testing-library/react';
import type { Application } from '../../services/types/application';
import { renderWithProviders } from '../../test/TestUtils';
import type { ApplicationSort } from './applicationSort';
import { ApplicationResults } from './ApplicationListViews';

const TITLES = ['Alpha role', 'Zeta role', 'Mid role'];

function app(id: number, changedAt: string): Application {
  return {
    id,
    jobId: id,
    portfolioId: 1,
    status: 'applied',
    notes: null,
    appliedAt: '2025-01-10',
    followUpAt: null,
    tags: [],
    statusChangedAt: changedAt,
    createdAt: '2025-01-09T10:00:00.000Z',
  };
}

const APPS = [
  app(1, '2025-01-10T10:00:00.000Z'),
  app(2, '2025-01-12T10:00:00.000Z'),
  app(3, '2025-01-11T10:00:00.000Z'),
];

function renderResults(sort: ApplicationSort) {
  renderWithProviders(
    <ApplicationResults
      applications={APPS}
      total={APPS.length}
      view="list"
      selected={new Set()}
      sort={sort}
      titleFor={(a) => TITLES[a.jobId - 1] ?? ''}
      companyForJob={() => null}
      summaryForJob={() => null}
      titleByJobId={new Map()}
      onToggleSelect={jest.fn()}
      onRequestAdvance={jest.fn()}
    />,
  );
}

function renderedTitles(): (string | null)[] {
  return screen
    .getAllByRole('heading', { level: 3 })
    .map((el) => el.textContent);
}

describe('ApplicationResults sorting', () => {
  it('orders by most recent activity', () => {
    renderResults('recent');
    expect(renderedTitles()).toEqual(['Zeta role', 'Mid role', 'Alpha role']);
  });

  it('orders alphabetically by title', () => {
    renderResults('title');
    expect(renderedTitles()).toEqual(['Alpha role', 'Mid role', 'Zeta role']);
  });
});
