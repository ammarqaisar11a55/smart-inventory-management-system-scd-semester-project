/*
 * main.jsx - React entry point.
 * Loads the design tokens ONCE at the root (single source of truth for the
 * theme), then wraps the app in the router, auth and toast providers.
 */
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import '@fontsource-variable/inter';
import './styles/tokens.css';
import './styles/app.css';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './components/Toast.jsx';

// Apply the saved theme before the first paint to avoid a flash.
document.documentElement.dataset.theme = localStorage.getItem('theme') || 'light';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
