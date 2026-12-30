import '@testing-library/jest-dom';
import { waitFor } from '@testing-library/react';
import { act } from 'react';
import { mountAppRoot, reloadOnStaleChunk } from './MountApp';

function addRootElement(): HTMLElement {
  const container = document.createElement('div');
  container.id = 'root';
  document.body.appendChild(container);
  return container;
}

describe('mountAppRoot', () => {
  it('renders the node into #root', async () => {
    const container = addRootElement();

    act(() => {
      mountAppRoot(<div>app marker</div>);
    });

    await waitFor(() => {
      expect(container).toHaveTextContent('app marker');
    });
    container.remove();
  });

  it('throws when #root is missing', () => {
    expect(() => {
      mountAppRoot(<div />);
    }).toThrow('#root');
  });
});

describe('reloadOnStaleChunk', () => {
  it('calls the injected reload on vite:preloadError', () => {
    const reload = jest.fn();
    reloadOnStaleChunk(reload);

    window.dispatchEvent(new Event('vite:preloadError'));

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('defaults to window.location.reload', () => {
    reloadOnStaleChunk();

    // jsdom cannot navigate; the not-implemented warning is expected noise.
    window.dispatchEvent(new Event('vite:preloadError'));
  });
});
