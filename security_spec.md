# Security Specification — Tax Saving Assistant

## 1. Data Invariants
- All user profiles (`/users/{userId}`) contain PII (`email`, `displayName`) and are strictly readable and writable only by the authenticated owner whose `uid == userId`. Listing `/users` is denied.
- Every saved tax plan (`/taxPlans/{planId}`) and advisory report (`/advisoryReports/{reportId}`) belongs to exactly one `ownerId` matching `request.auth.uid`.
- All write operations require a verified Google account (`request.auth.token.email_verified == true`).
- `ownerId`, `uid`, and `createdAt` are immutable after document creation.
- Timestamps (`createdAt`, `updatedAt`) must strictly equal `request.time`.
- All document IDs match `^[a-zA-Z0-9_\-]+$` and are at most 128 characters.
- No shadow/unexpected fields are permitted on create (`hasAll` + `hasOnly`) or update (`affectedKeys().hasOnly(...)`).
- Recommendation arrays in `advisoryReports` are capped at 10 items and checked for element type safety (`map`).

## 2. The "Dirty Dozen" Malicious Payloads (All Must Return `PERMISSION_DENIED`)
1. Unauthenticated read of `/users/userA`.
2. Unauthenticated list of `/taxPlans`.
3. Cross-user read of `/users/userB` by `userA`.
4. Cross-user list of `/taxPlans` without `where('ownerId', '==', uid)`.
5. Identity spoofing on create: `/taxPlans/plan1` with `ownerId: "userB"` sent by `userA`.
6. Unverified email write: `/taxPlans/plan1` sent when `email_verified == false`.
7. Shadow field injection on create: `/taxPlans/plan1` containing `isAdmin: true`.
8. Shadow field injection on update: updating `/taxPlans/plan1` with `verified: true`.
9. Immutable field overwrite: updating `/taxPlans/plan1` to change `ownerId` or `createdAt`.
10. Client-forged timestamp: creating `/taxPlans/plan1` with `createdAt: "2020-01-01T00:00:00Z"`.
11. Resource poisoning ID: creating `/taxPlans/<150-char-invalid-id!>`.
12. Value poisoning / unbounded array: creating `/advisoryReports/rep1` with 25 recommendation items or a 5000-character `planName`.
