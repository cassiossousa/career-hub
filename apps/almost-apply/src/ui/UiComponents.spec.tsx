/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */

import { StatusChip } from '@career-hub/ui/components';
import { renderIntoDom } from '../testkit/specHelpers';

describe('@career-hub/ui/components under React 19', () => {
  it('renders a shared component', () => {
    const { container, unmount } = renderIntoDom(
      <StatusChip label="Ready" color="success" />,
    );
    expect(container.textContent).toContain('Ready');
    unmount();
  });
});
