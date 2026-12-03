// [GSA-APP-F-MN] - Main React Entry Point
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { installApiFetchInterceptor } from './lib/apiBase';

installApiFetchInterceptor();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
