/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function createFirestoreClient(): Firestore {
  try {
    // CRITICAL: Must pass firestoreDatabaseId from firebase-applet-config.json
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch (err) {
    console.warn('Firestore persistentLocalCache fallback to default instance:', err);
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreClient();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

/**
 * Returns true only when a genuine Firebase Authentication session exists
 * (and matches expectedUid if provided). Local guest/demo accounts return false.
 */
export function hasFirebaseAuthSession(expectedUid?: string | null): boolean {
  const current = auth.currentUser;
  if (!current) return false;
  if (expectedUid && current.uid !== expectedUid) return false;
  return true;
}

/**
 * Validate Firestore live connection on startup
 */
export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore is running in offline mode or network is slow.');
      return false;
    }
    // Expected to get a permission denied or not-found document in test, which confirms server is reached
    return true;
  }
}

testFirestoreConnection().catch((err) => {
  console.debug('Firestore probe completed:', err);
});
