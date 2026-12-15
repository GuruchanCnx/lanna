/**
 * Payload-First Security Test Cases for Firestore Rules (Wanchai Storefront)
 * Covers the Dirty Dozen adversarial vectors defined in security_spec.md.
 */

export interface SecurityTestCase {
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    name: 'Reject unauthenticated FCM token write',
    collection: 'fcmSubscriptions/user-1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { userId: 'user-1', token: 'fake-token-123456', enabled: true, platform: 'web' },
  },
  {
    name: 'Reject cross-user FCM subscription spoofing',
    collection: 'fcmSubscriptions/victim-uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { userId: 'attacker-uid', token: 'fake-token-123456', enabled: true, platform: 'web' },
  },
  {
    name: 'Reject shadow field injection on FCM subscription',
    collection: 'fcmSubscriptions/user-1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { userId: 'user-1', token: 'valid-token-123456', enabled: true, platform: 'web', isAdmin: true },
  },
  {
    name: 'Reject oversized token Denial-of-Wallet payload',
    collection: 'fcmSubscriptions/user-1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { userId: 'user-1', token: 'x'.repeat(600), enabled: true, platform: 'web' },
  },
  {
    name: 'Reject non-admin customer forcing order status to ready',
    collection: 'orders/ord-1001',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'ready' },
  },
  {
    name: 'Reject non-admin modifying product catalog stock',
    collection: 'products/snack-1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { stock: 9999 },
  },
  {
    name: 'Reject self-promotion into admins collection',
    collection: 'admins/attacker-uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'attacker-uid', email: 'attacker@example.com' },
  },
  {
    name: 'Reject cross-user FCM subscription read',
    collection: 'fcmSubscriptions/other-user',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
];
