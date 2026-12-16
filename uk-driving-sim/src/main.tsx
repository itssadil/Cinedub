import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { telemetry } from './game/telemetry';
import { useGameStore } from './store/useGameStore';

declare global {
  interface Window { __sim?: { telemetry: typeof telemetry; store: typeof useGameStore; three?: unknown; debug?: unknown } }
}
// Dev-only hook for automated smoke tests / debugging in the console.
if (import.meta.env.DEV) window.__sim = { telemetry, store: useGameStore };

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
