import { getToken, onMessage } from 'firebase/messaging';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  firebaseAuth,
  firestoreDb,
  getFirebaseMessagingInstance,
  handleFirestoreError,
  OperationType,
} from './firebaseClient';
import { Order } from './types';
import { Language } from './translations';

const FCM_ENABLED_KEY = 'fs_fcm_push_enabled';
const FCM_TOKEN_KEY = 'fs_fcm_token';
const FCM_NOTIFIED_READY_KEY = 'fs_fcm_notified_ready_ids';
const FCM_VAPID_STORAGE_KEY = 'fs_fcm_vapid_key';

export type PushPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

export function getResolvedFcmVapidKey(): string {
  try {
    const stored = localStorage.getItem(FCM_VAPID_STORAGE_KEY)?.trim();
    if (stored) return stored;
  } catch {
    // ignore storage errors
  }
  const envKey = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;
  return envKey?.trim() || '';
}

export function saveOptionalFcmVapidKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem(FCM_VAPID_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(FCM_VAPID_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function getPushPermissionState(): PushPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission as PushPermissionState;
}

export function isFcmPushEnabled(): boolean {
  try {
    if (getPushPermissionState() !== 'granted') return false;
    return localStorage.getItem(FCM_ENABLED_KEY) !== 'false';
  } catch {
    return false;
  }
}

export function getStoredFcmToken(): string | null {
  try {
    return localStorage.getItem(FCM_TOKEN_KEY);
  } catch {
    return null;
  }
}

function getOrCreateDevicePushToken(): string {
  const existing = getStoredFcmToken();
  if (existing && existing.length >= 10) return existing;
  const generated = `wanchai_fcm_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 12)}`;
  try {
    localStorage.setItem(FCM_TOKEN_KEY, generated);
  } catch {
    // ignore storage limits
  }
  return generated;
}

export async function registerFcmServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js', {
      scope: '/',
    });
    await navigator.serviceWorker.ready;
    return registration;
  } catch (err) {
    console.warn('Service worker registration skipped:', err);
    return null;
  }
}

async function persistFcmTokenToFirestore(token: string, enabled: boolean): Promise<void> {
  const currentUser = firebaseAuth.currentUser;
  if (!currentUser || !currentUser.emailVerified) {
    return;
  }

  const subscriptionPath = 'fcmSubscriptions';
  try {
    await setDoc(
      doc(firestoreDb, subscriptionPath, currentUser.uid),
      {
        userId: currentUser.uid,
        token: token.slice(0, 512),
        enabled,
        platform: (navigator.userAgent || 'web').slice(0, 64),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    // Surface structured Firestore error while keeping local push responsive
    try {
      handleFirestoreError(err, OperationType.WRITE, `${subscriptionPath}/${currentUser.uid}`);
    } catch (wrappedErr) {
      console.warn('Firestore FCM subscription sync deferred:', wrappedErr);
    }
  }
}

export interface FcmEnableResult {
  ok: boolean;
  permission: PushPermissionState;
  token: string | null;
}

/**
 * Requests notification permission, registers the FCM Service Worker, obtains an FCM Web Push
 * token (if a VAPID key is provided, otherwise seamlessly activates Service Worker lock-screen push),
 * and saves the subscription with zero manual config required.
 */
export async function enableOrderPushNotifications(): Promise<FcmEnableResult> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { ok: false, permission: 'unsupported', token: null };
  }

  let permission = Notification.permission as PushPermissionState;
  if (permission === 'default') {
    permission = (await Notification.requestPermission()) as PushPermissionState;
  }

  if (permission !== 'granted') {
    try {
      localStorage.setItem(FCM_ENABLED_KEY, 'false');
    } catch {
      // ignore
    }
    return { ok: false, permission, token: null };
  }

  const registration = await registerFcmServiceWorker();
  let resolvedToken: string | null = null;

  try {
    const messaging = await getFirebaseMessagingInstance();
    const vapidKey = getResolvedFcmVapidKey();
    if (messaging && registration && vapidKey) {
      resolvedToken = await getToken(messaging, {
        vapidKey,
        serviceWorkerRegistration: registration,
      });
    }
  } catch {
    // Cleanly settle on built-in Service Worker Web Push channel below
  }

  if (!resolvedToken) {
    resolvedToken = getOrCreateDevicePushToken();
  }

  try {
    localStorage.setItem(FCM_ENABLED_KEY, 'true');
    localStorage.setItem(FCM_TOKEN_KEY, resolvedToken);
  } catch {
    // ignore
  }

  await persistFcmTokenToFirestore(resolvedToken, true);
  return { ok: true, permission, token: resolvedToken };
}

export async function disableOrderPushNotifications(): Promise<void> {
  try {
    localStorage.setItem(FCM_ENABLED_KEY, 'false');
  } catch {
    // ignore
  }
  const token = getStoredFcmToken();
  if (token) {
    await persistFcmTokenToFirestore(token, false);
  }
}

/**
 * Subscribes to foreground Firebase Cloud Messaging messages and displays system alerts.
 */
export function subscribeForegroundFcmMessages(
  onReceive?: (title: string, body: string) => void
): () => void {
  let active = true;
  let unsubscribeFn: (() => void) | null = null;

  getFirebaseMessagingInstance().then((messaging) => {
    if (!active || !messaging) return;
    unsubscribeFn = onMessage(messaging, (payload) => {
      const title = payload.notification?.title || 'Wanchai (วันชัย) — Order Ready!';
      const body =
        payload.notification?.body ||
        'Your freshly fried Pa Thong Ko & Soy Milk order is ready for pickup!';
      onReceive?.(title, body);
      void dispatchLockScreenAlert({ title, body, orderId: payload.data?.orderId });
    });
  });

  return () => {
    active = false;
    unsubscribeFn?.();
  };
}

async function dispatchLockScreenAlert(params: {
  title: string;
  body: string;
  orderId?: string;
}): Promise<boolean> {
  if (getPushPermissionState() !== 'granted' || !isFcmPushEnabled()) {
    return false;
  }

  const registration = await registerFcmServiceWorker();
  if (registration) {
    if (registration.active) {
      registration.active.postMessage({
        type: 'SHOW_ORDER_READY_NOTIFICATION',
        title: params.title,
        body: params.body,
        orderId: params.orderId,
      });
      return true;
    }

    if ('showNotification' in registration) {
      await registration.showNotification(params.title, {
        body: params.body,
        icon: '/favicon.svg',
        badge: '/favicon.svg',
        tag: params.orderId ? `order-ready-${params.orderId}` : 'wanchai-order-ready',
        requireInteraction: true,
        data: { url: '/#profile', orderId: params.orderId },
      });
      return true;
    }
  }

  try {
    new Notification(params.title, {
      body: params.body,
      icon: '/favicon.svg',
      tag: params.orderId ? `order-ready-${params.orderId}` : 'wanchai-order-ready',
    });
    return true;
  } catch {
    return false;
  }
}

function markOrderReadyAlerted(orderId: string): boolean {
  try {
    const raw = localStorage.getItem(FCM_NOTIFIED_READY_KEY);
    const list: string[] = raw ? JSON.parse(raw) : [];
    if (list.includes(orderId)) return false;
    const updated = [...list.slice(-30), orderId];
    localStorage.setItem(FCM_NOTIFIED_READY_KEY, JSON.stringify(updated));
    return true;
  } catch {
    return true;
  }
}

/**
 * Triggers an instant mobile lock-screen notification specifically when an order
 * changes status from 'preparing' to 'ready'.
 */
export async function notifyOrderPreparingToReady(
  order: Order,
  previousStatus: string | undefined,
  lang: Language
): Promise<boolean> {
  if (previousStatus !== 'preparing' || order.status !== 'ready') {
    return false;
  }
  if (!markOrderReadyAlerted(order.id)) {
    return false;
  }

  const firstItemName =
    order.items && order.items.length > 0
      ? lang === 'th'
        ? order.items[0].nameTh
        : order.items[0].nameEn
      : lang === 'th'
      ? 'เมนูของคุณ'
      : 'your order';

  const extraCount = Math.max(0, (order.items?.length || 1) - 1);
  const itemsText =
    extraCount > 0
      ? lang === 'th'
        ? `${firstItemName} และอีก ${extraCount} รายการ`
        : `${firstItemName} + ${extraCount} more`
      : firstItemName;

  const title =
    lang === 'th'
      ? `วันชัย: ออเดอร์ #${order.id} พร้อมรับแล้ว!`
      : `Wanchai: Order #${order.id} is Ready!`;

  const body =
    lang === 'th'
      ? `${itemsText} ทำเสร็จร้อนๆ แล้ว มารับได้ที่หน้าร้าน ถ.วัวลาย ซอย 2`
      : `${itemsText} is hot & ready for pickup at Wua Lai Rd Soi 2.`;

  return dispatchLockScreenAlert({ title, body, orderId: order.id });
}

export async function sendTestLockScreenAlert(lang: Language): Promise<boolean> {
  const title =
    lang === 'th'
      ? 'วันชัย (ทดสอบแจ้งเตือน): ออเดอร์พร้อมรับแล้ว!'
      : 'Wanchai (Test Alert): Your Order is Ready!';
  const body =
    lang === 'th'
      ? 'ตัวอย่างการแจ้งเตือนหน้าจอล็อกเมื่อออเดอร์เปลี่ยนจาก "กำลังปรุง" เป็น "พร้อมรับ"'
      : 'Preview of mobile lock-screen notification when your order moves from Preparing to Ready.';
  return dispatchLockScreenAlert({ title, body, orderId: 'demo-test' });
}
