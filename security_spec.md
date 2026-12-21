# ThinkFirst Security Specification

## Data Invariants
1. Every document lives strictly under `/users/{userId}` and belongs exclusively to the authenticated owner (`request.auth.uid == userId`).
2. No PII (`email`, `phone`, `address`) is stored in Firestore documents; Google Auth holds identity metadata separately.
3. All write operations require `isVerifiedUser()` (`request.auth != null && request.auth.token.email_verified == true`).
4. Every document ID path variable is validated with `isValidId(id)` (`size() <= 128 && matches('^[a-zA-Z0-9_\\-]+$')`) on `get`, `create`, `update`, and `delete`.
5. Every `create` enforces exact required and allowed keys (`hasAll` + `hasOnly`), owner UID match (`ownerId == request.auth.uid`), bounded string/list sizes, and server timestamp integrity (`createdAt == request.time`).
6. Every `update` begins with the entity validation helper, locks immutable fields (`ownerId`, `createdAt`), uses `affectedKeys().hasOnly(...)`, and enforces `updatedAt == request.time` on mutable settings.
7. Every `list` query explicitly enforces ownership via `resource.data.ownerId == request.auth.uid && request.auth.uid == userId`.

## Dirty Dozen Adversarial Payloads (Must All Be Denied)
1. Unauthenticated read of `/users/alice/sessions/s1`.
2. Authenticated user Bob reading Alice's `/users/alice/sessions/s1`.
3. Authenticated user Bob listing `/users/alice/sessions`.
4. Unverified email user writing `/users/alice`.
5. Owner Alice creating a session with spoofed `ownerId: "bob"`.
6. Owner Alice creating a session with shadow ghost field `isAdmin: true`.
7. Owner Alice creating a session with client-forged timestamp `createdAt: "2020-01-01"`.
8. Owner Alice injecting a 1.5KB junk document ID in `/users/alice/sessions/<1500chars>`.
9. Owner Alice setting `confidenceBefore: 99` outside `[1, 5]`.
10. Owner Alice storing an unbounded `modesUsed` array with 50 items.
11. Owner Alice storing an 8,000-character `draftText` exceeding maxLength `4000`.
12. Owner Alice updating `/users/alice` with `affectedKeys` containing immutable `createdAt` or `ownerId`.
