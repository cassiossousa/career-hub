/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */

import { act, type ReactElement } from 'react';
import { renderIntoDom } from '../testkit/specHelpers';
import { MountRoot, mountRoot } from './MountRoot';

function Probe() {
  return <p>probe-marker</p>;
}

describe('MountRoot', () => {
  it('renders the app inside the theme provider', () => {
    const { container, unmount } = renderIntoDom(<MountRoot App={Probe} />);
    expect(container.textContent).toContain('probe-marker');
    unmount();
  });

  it('mountRoot renders the node into #root', () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    const root = document.createElement('div');
    root.id = 'root';
    document.body.appendChild(root);
    const node: ReactElement = <p>mounted-marker</p>;
    act(() => {
      mountRoot(node);
    });
    expect(root.textContent).toContain('mounted-marker');
    root.remove();
  });
});
