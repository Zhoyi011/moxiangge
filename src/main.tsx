import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import {
  protectAppRuntime,
  applyUiScale,
  getSavedUiScale,
  verifyOfflineCacheIntegrity,
  isPackagedNativeShell,
  isInsecureHttpContext,
} from './utils/cryptoVault';

// Initialize lightweight runtime integrity protection & security watermarking
protectAppRuntime();

// Apply user saved UI scale for varied screen resolutions
applyUiScale(getSavedUiScale());

// Register PWA service worker for web/PWA offline storage (skip inside Capacitor/Tauri/Electron shells or insecure HTTP)
const isBundledShell = isPackagedNativeShell();
const isInsecureHttp = isInsecureHttpContext();
if ('serviceWorker' in navigator && !isBundledShell && !isInsecureHttp) {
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
