import { render, screen } from '@testing-library/react';
import { App } from './App';
import { ProvidersWrapper } from './test/TestUtils';

describe('App', () => {
  afterEach(() => {
    window.history.pushState({}, '', '/');
  });

  it('renders the dashboard route with layout', async () => {
    window.history.pushState({}, '', '/');
    render(<App />, { wrapper: ProvidersWrapper });
    expect(await screen.findByText('Job Tracker')).toBeInTheDocument();
    expect(
      await screen.findByText('Total Jobs', {}, { timeout: 10000 }),
    ).toBeInTheDocument();
  }, 30000);

  it('renders the not-found state for unknown routes', () => {
    window.history.pushState({}, '', '/definitely-not-a-route');
    render(<App />, { wrapper: ProvidersWrapper });
    const notFound = screen.getByText('Page not found.');
    expect(notFound).toBeInTheDocument();
    expect(document.getElementById('main-content')).toHaveTextContent(
      'Page not found.',
    );
  });
});
