import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerSW } from 'virtual:pwa-register';
import {
  notifyNeedRefresh,
  notifyOfflineReady,
  setUpdateSWHandler,
} from './lib/pwaEvents';

// Protection against infinite reload loops from legacy Service Workers or caches
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.DEV) {
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      for (const registration of registrations) {
        registration.unregister();
      }
    });
  } else {
    const updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        notifyNeedRefresh();
      },
      onOfflineReady() {
        notifyOfflineReady();
      },
    });
    setUpdateSWHandler(updateSW);
  }
}

createRoot(document.getElementById('root')!).render(<App />);
