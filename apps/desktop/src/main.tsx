import React from 'react';
import ReactDOM from 'react-dom/client';
import { AuthGate } from './features/auth/AuthGate';
import './styles/index.css';

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <AuthGate />
  </React.StrictMode>,
);
