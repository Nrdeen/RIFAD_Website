import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {I18nProvider} from './lib/i18n.tsx';
import './index.css';
import './mirbah-admin-enterprise.css';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}

createRoot(document.getElementById('root')!).render(
  <I18nProvider>
    <App />
  </I18nProvider>
);
