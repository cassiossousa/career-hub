import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/TestUtils';
import { PageContainer } from './PageContainer';

describe('PageContainer', () => {
  it('renders children inside a vertical stack', () => {
    const { container } = renderWithProviders(
      <PageContainer>
        <div>first</div>
        <div>second</div>
      </PageContainer>,
    );
    expect(screen.getByText('first')).toBeInTheDocument();
    expect(screen.getByText('second')).toBeInTheDocument();
    expect(container.querySelector('.MuiStack-root')).not.toBeNull();
  });

  it('caps the width when maxWidth is provided', () => {
    const { container } = renderWithProviders(
      <PageContainer maxWidth={720}>
        <div>content</div>
      </PageContainer>,
    );
    const stack = container.querySelector('.MuiStack-root');
    expect(stack).toHaveStyle({ maxWidth: '720px' });
  });

  it('leaves the width uncapped by default', () => {
    const { container } = renderWithProviders(
      <PageContainer>
        <div>content</div>
      </PageContainer>,
    );
    const stack = container.querySelector('.MuiStack-root');
    expect(stack).not.toHaveStyle({ maxWidth: '720px' });
  });
});
