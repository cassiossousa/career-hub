// @regression-guard: LoadingState/SkeletonGrid name their status region from the active locale
import { screen } from '@testing-library/react';
import { dictionary as en } from '../../i18n/locales/en';
import { renderWithProviders } from '../../test/TestUtils';
import { LoadingState, SkeletonGrid } from './AsyncStatus';

// Rendering itself is covered by @career-hub/ui Feedback.spec; this spec
// only guards the facade's locale injection.
describe('AsyncStatus', () => {
  it('LoadingState names its status region from the locale', () => {
    renderWithProviders(<LoadingState />);
    expect(screen.getByLabelText(en.common.loading)).toHaveAttribute(
      'aria-label',
      en.common.loading,
    );
  });

  it('SkeletonGrid labels its region from the locale', () => {
    renderWithProviders(<SkeletonGrid count={1} />);
    expect(screen.getByLabelText(en.common.loading)).toHaveAttribute(
      'aria-label',
      en.common.loading,
    );
  });
});
