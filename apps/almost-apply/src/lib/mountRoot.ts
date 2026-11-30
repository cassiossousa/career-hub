import { createElement, type ReactElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

export function mountRoot(node: ReactElement): void {
  const container = document.getElementById('root');
  if (container === null) throw new Error('Missing #root element');
  createRoot(container).render(createElement(StrictMode, null, node));
}
