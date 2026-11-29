/// <reference types="@capacitor-firebase/authentication" />

import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.moxiangge.app',
  appName: '墨香阁',
  webDir: 'dist',
  plugins: {
    FirebaseAuthentication: {
      skipNativeAuth: true,
      providers: ['google.com'],
    },
  },
  server: {
    androidScheme: 'https',
    hostname: 'localhost',
    allowNavigation: [
      'https://moxiangge.ai.studio',
      'https://*.ai.studio',
      'https://*.run.app',
      'https://elite-ridge-b8gvj.firebaseapp.com',
      'https://*.firebaseapp.com',
      'https://*.googleapis.com',
      'https://accounts.google.com',
      'https://cdn.jsdelivr.net',
    ],
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
