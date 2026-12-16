import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  disableNetwork,
  enableNetwork,
  doc,
  getDocFromServer,
  type Firestore,
} from 'firebase/firestore';
import { getMessaging, isSupported, Messaging } from 'firebase/messaging';
import firebaseConfig from '../../firebase-applet-config.json';

export const firebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      firebaseApp,
      {
        experimentalAutoDetectLongPolling: true,
        experimentalLongPollingOptions: { timeoutSeconds: 5 },
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
  }
}

export const firestoreDb = createFirestoreInstance();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: firebaseAuth.currentUser?.uid,
      email: firebaseAuth.currentUser?.email,
      emailVerified: firebaseAuth.currentUser?.emailVerified,
      isAnonymous: firebaseAuth.currentUser?.isAnonymous,
      tenantId: firebaseAuth.currentUser?.tenantId,
      providerInfo:
        firebaseAuth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function verifyFirestoreConfigViaRest(): Promise<
  'valid' | 'misconfigured' | 'network_unreachable'
> {
  if (typeof fetch !== 'function') return 'network_unreachable';
  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller
    ? setTimeout(() => controller.abort(), 5000)
    : null;
  try {
    const endpoint =
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        firebaseConfig.projectId
      )}/databases/${encodeURIComponent(
        firebaseConfig.firestoreDatabaseId || '(default)'
      )}/documents/test/connection?key=${encodeURIComponent(
        firebaseConfig.apiKey
      )}`;
    const response = await fetch(endpoint, {
      method: 'GET',
      cache: 'no-store',
      signal: controller?.signal,
    });
    if (response.ok) return 'valid';

    const payload = (await response.json().catch(() => null)) as {
      error?: { status?: string; message?: string };
    } | null;
    const msg = payload?.error?.message || '';
    if (
      response.status === 404 &&
      payload?.error?.status === 'NOT_FOUND' &&
      msg.includes('documents/test/connection')
    ) {
      return 'valid';
    }
    if (
      response.status === 400 ||
      response.status === 401 ||
      response.status === 403 ||
      response.status === 404
    ) {
      return 'misconfigured';
    }
    return 'network_unreachable';
  } catch {
    return 'network_unreachable';
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
}

let connectionChecked = false;
export async function testConnection(): Promise<void> {
  if (connectionChecked) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  connectionChecked = true;

  const probeRef = doc(firestoreDb, 'test', 'connection');
  try {
    await getDocFromServer(probeRef);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return;
      }
      const restStatus = await verifyFirestoreConfigViaRest();
      if (restStatus === 'misconfigured') {
        console.error('Please check your Firebase configuration.');
        return;
      }
      if (restStatus === 'network_unreachable') {
        console.warn(
          'Firestore backend currently unreachable from this device network.'
        );
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 800));
      try {
        await disableNetwork(firestoreDb);
        await enableNetwork(firestoreDb);
        await getDocFromServer(probeRef);
      } catch (retryError) {
        if (
          retryError instanceof Error &&
          retryError.message.includes('the client is offline')
        ) {
          console.warn(
            'Firestore real-time channel delayed; REST health check confirmed configuration is valid.'
          );
        }
      }
    }
  }
}

function scheduleBootConnectionCheck(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    void testConnection();
    return;
  }

  const runWhenVisible = () => {
    if (document.visibilityState === 'hidden') {
      const onVisible = () => {
        if (document.visibilityState !== 'hidden') {
          document.removeEventListener('visibilitychange', onVisible);
          void testConnection();
        }
      };
      document.addEventListener('visibilitychange', onVisible);
      return;
    }
    setTimeout(() => {
      void testConnection();
    }, 150);
  };

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', runWhenVisible, { once: true });
  } else {
    runWhenVisible();
  }
}

scheduleBootConnectionCheck();

let cachedMessaging: Promise<Messaging | null> | null = null;
export function getFirebaseMessagingInstance(): Promise<Messaging | null> {
  if (cachedMessaging) return cachedMessaging;
  cachedMessaging = isSupported()
    .then((supported) => (supported ? getMessaging(firebaseApp) : null))
    .catch(() => null);
  return cachedMessaging;
}

export async function signInWithFirebaseGooglePopup() {
  const provider = new GoogleAuthProvider();
  return signInWithPopup(firebaseAuth, provider);
}
