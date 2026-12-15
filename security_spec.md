# Wanchai Soy Milk & Pa Thong Ko — Security Specification (Eight Pillars TDD)

## 1. Data Invariants
1. Every document ID (`productId`, `orderId`, `userId`, `adminId`, `ingredientId`, `settingId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
2. `fcmSubscriptions/{userId}` may only be read, created, updated, or deleted by the verified authenticated owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) or a verified admin.
3. `orders/{orderId}` can only be read or listed when `resource.data.userId == request.auth.uid` or `isAdmin()`. Client updates by non-admins cannot jump status to `ready` or `completed` or tamper with `total`/`userId`.
4. `products/{productId}` catalog is publicly readable (`get`/`list`) for storefront display, while writes are restricted exclusively to verified admins.
5. `ingredients/{ingredientId}` is strictly isolated to verified admins for `get`, `list`, `create`, `update`, and `delete`, with strict numeric bounds, bounded `linkedCategories` array size, and `updatedAt == request.time`.
6. `storeSettings/{settingId}` supports direct `get` by `settingId` for storefront display (never `list`), while `create`, `update`, and `delete` require `isAdmin()` with strict schema and `updatedAt == request.time`.
7. All timestamps (`createdAt`, `updatedAt`) on writes must equal `request.time`.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated write to `fcmSubscriptions/user-1`.
2. Unverified-email user attempting to create `fcmSubscriptions/{uid}`.
3. User A attempting to overwrite `fcmSubscriptions/{userB}` (`userId` spoofing).
4. Shadow update injecting `isAdmin: true` into `fcmSubscriptions/{uid}`.
5. Oversized `token` (> 512 chars) injected into `fcmSubscriptions/{uid}` (Denial of Wallet).
6. Document ID poisoning: writing `orders/../../etc/passwd` or 500-char ID.
7. Non-admin customer attempting to update `orders/{orderId}` status directly to `'ready'`.
8. Customer attempting to list all `orders` without scoping to `resource.data.userId == request.auth.uid`.
9. Forging `createdAt` with a client backdated timestamp on order creation.
10. Non-admin attempting to delete or modify `products/snack-1` price or stock, or modify `storeSettings/chefSpecial`.
11. User attempting to self-grant admin by writing `admins/{request.auth.uid}`.
12. Reading `fcmSubscriptions/{otherUid}` as a non-owner authenticated user or reading/updating `ingredients/ing-soybeans` as a non-admin.
