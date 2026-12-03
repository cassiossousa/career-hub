import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { routePaths } from '../../app/routePaths';
import { appRoutes } from '../../app/routes';
import { seedApplyRuns } from '../../mocks/seeds/seedApplyRuns';
import { server } from '../../mocks/server';
import { renderWithProviders } from '../../test/TestUtils';
import { JobDetail } from './JobDetail';

const applyRunReviewRoute = appRoutes.find(
  (route) => route.path === routePaths.applyRun(':id'),
);
if (applyRunReviewRoute === undefined) {
  throw new Error('expected apply run review route to be registered');
}
const ApplyRunReview = applyRunReviewRoute.Component;

function renderDetail(route: string) {
  return renderWithProviders(
    <Routes>
      <Route path="/jobs/:id" element={<JobDetail />} />
      <Route
        path="/apply/:id"
        element={
          <Suspense fallback={null}>
            <ApplyRunReview />
          </Suspense>
        }
      />
    </Routes>,
    { route },
  );
}

describe('JobDetail', () => {
  it('renders job details for a valid id', async () => {
    renderDetail(routePaths.jobDetail('1'));
    await waitFor(() => {
      expect(screen.getByText('Frontend Developer')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /back/i })).toBeInTheDocument();
  });

  it('shows not-found for an invalid id', () => {
    renderDetail(routePaths.jobDetail('abc'));
    expect(screen.getByText('Job not found.')).toBeInTheDocument();
  });

  it('shows the existing application status for tracked jobs', async () => {
    renderDetail(routePaths.jobDetail('1'));
    expect(
      await screen.findByText('Applied', {}, { timeout: 8000 }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /view application/i }),
    ).toBeInTheDocument();
  });

  it('shows an error state when the job request fails', async () => {
    server.use(
      http.get('/api/jobs/:id', () =>
        HttpResponse.json(
          { error: { code: 'UPSTREAM', message: 'Job unavailable' } },
          { status: 500 },
        ),
      ),
    );
    renderDetail(routePaths.jobDetail('1'));
    expect(await screen.findByText('Job unavailable')).toBeInTheDocument();
  });

  it('creates an application via mark-as-applied', async () => {
    const user = userEvent.setup();
    // job 4 has no seeded application, so the action buttons are shown
    renderDetail(routePaths.jobDetail('4'));
    const button = await screen.findByRole('button', {
      name: 'Mark as applied',
    });
    await user.click(button);
    const dialog = await screen.findByRole('dialog');
    await user.click(
      within(dialog).getByRole('button', { name: 'Mark as applied' }),
    );
    await waitFor(
      () => {
        expect(screen.getByText('Applied')).toBeInTheDocument();
      },
      { timeout: 5000 },
    );
  });

  it('enqueues an apply run for saved applications', async () => {
    const user = userEvent.setup();
    let postedApplicationId: string | null = null;
    server.use(
      http.post('/api/applications/:id/apply', ({ params }) => {
        postedApplicationId = String(params.id);
        const run = seedApplyRuns[0];
        if (run === undefined) throw new Error('expected seeded apply run');
        return HttpResponse.json(run, { status: 201 });
      }),
    );
    // job 3 maps to application 3, which is 'saved'
    renderDetail(routePaths.jobDetail('3'));
    const button = await screen.findByRole('button', {
      name: /almost apply/i,
    });
    await user.click(button);
    await waitFor(() => {
      expect(postedApplicationId).toBe('3');
    });
  });

  it('almost apply creates a saved application, enqueues a run, and opens the review', async () => {
    const user = userEvent.setup();
    // job 4 has no seeded application; its URL matches no known ATS host,
    // so the drained run carries the generic checklist (ADR 0037).
    renderDetail(routePaths.jobDetail('4'));
    const button = await screen.findByRole('button', {
      name: 'Almost apply',
    });
    await user.click(button);

    expect(
      await screen.findByRole(
        'heading',
        { name: 'Apply run review' },
        { timeout: 8000 },
      ),
    ).toBeInTheDocument();
    expect(await screen.findByText(/generic checklist/i)).toBeInTheDocument();
  }, 15000);

  it('hides the almost-apply action for non-saved applications', async () => {
    renderDetail(routePaths.jobDetail('1'));
    await screen.findByText('Applied', {}, { timeout: 8000 });
    expect(
      screen.queryByRole('button', { name: /almost apply/i }),
    ).not.toBeInTheDocument();
  });
});
