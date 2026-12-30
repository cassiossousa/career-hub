import { mountAppRoot, reloadOnStaleChunk } from '@career-hub/ui/components';
import { BrowserRouter } from 'react-router-dom';
import { App } from './app/App';

// Stale chunk after a deploy must reload, not white-screen (ChunkLoadError).
reloadOnStaleChunk();

mountAppRoot(
  <BrowserRouter basename={import.meta.env.BASE_URL}>
    <App />
  </BrowserRouter>,
);
