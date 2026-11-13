import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { ErrorBoundary } from './app/ErrorBoundary';
import { applyTheme, readThemeHint } from './services/theme-storage';
import './styles/global.css';

// Toolbar popups size their viewport from the document. Only web previews
// should size the document from an already-established viewport instead.
if (window.location.protocol !== 'chrome-extension:') {
  document.documentElement.dataset.preview = '';
}

applyTheme(readThemeHint());

const root = document.getElementById('root');
if (!root) throw new Error('Pocket Calendar root element is missing.');

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
