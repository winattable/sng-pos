import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/tokens.css';
import './styles/print.css';
import { AppRouter } from './app/Router';

// Ensure dedicated print surface exists for @media print rules
if (typeof document !== 'undefined' && !document.getElementById('print-surface')) {
  const div = document.createElement('div');
  div.id = 'print-surface';
  document.body.appendChild(div);
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppRouter />
  </React.StrictMode>
);
