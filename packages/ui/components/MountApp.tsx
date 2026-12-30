import { type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

const ROOT_ELEMENT_ID = 'root';

/** Mounts `node` under StrictMode into the #root element; throws when absent. */
export function mountAppRoot(node: ReactNode): void {
  const container = document.getElementById(ROOT_ELEMENT_ID);
  if (container === null) {
    throw new Error(`Root element #${ROOT_ELEMENT_ID} not found`);
  }
  createRoot(container).render(<StrictMode>{node}</StrictMode>);
}

/** Reloads the page when Vite reports a stale chunk after a deploy. */
export function reloadOnStaleChunk(
  reload: () => void = () => {
    window.location.reload();
  },
): void {
  window.addEventListener('vite:preloadError', () => {
    reload();
  });
}
