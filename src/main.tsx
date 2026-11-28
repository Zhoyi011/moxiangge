import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import {
  protectAppRuntime,
  applyUiScale,
  getSavedUiScale,
  verifyOfflineCacheIntegrity,
} from './utils/cryptoVault';

// Initialize lightweight runtime integrity protection & security watermarking
protectAppRuntime();

// Apply user saved UI scale for varied screen resolutions
applyUiScale(getSavedUiScale());

// Register PWA service worker for offline storage (PWA / APK / EXE dual-mode)
if ('serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onOfflineReady() {
      localStorage.setItem('moxiang_offline_bundle_cached', 'true');
      void verifyOfflineCacheIntegrity({ repairOnMismatch: true });
    },
  });
}

// Run startup runtime integrity verification and re-verify when switching offline
if (typeof window !== 'undefined') {
  const scheduleCheck = () => {
    void verifyOfflineCacheIntegrity({ repairOnMismatch: true });
  };
  if (navigator.onLine) {
    window.setTimeout(scheduleCheck, 1500);
  } else {
    scheduleCheck();
  }
  window.addEventListener('offline', scheduleCheck);
}

createRoot(document.getElementById('root')!).render(<App />);
