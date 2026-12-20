import React from 'react';
import ReactDOM from 'react-dom/client';
import { DEFAULT_SETTINGS } from './core/settings/settings';
import { AuthGate } from './features/auth/AuthGate';
import { applyAppearance, systemPrefersDark } from './features/settings/apply-appearance';
import { WatercolorDefs } from './ui/watercolor/WatercolorDefs';
import './styles/index.css';

// Sign-in screens appear before the user's own settings load: follow the system until then.
applyAppearance(document.documentElement, DEFAULT_SETTINGS, systemPrefersDark());

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <WatercolorDefs />
    <AuthGate />
  </React.StrictMode>,
);
