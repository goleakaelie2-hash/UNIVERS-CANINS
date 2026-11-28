# Security Specification — Univers Canin Firestore Rules

## 1. Data Invariants
1. `users/{uid}` contains private PII (`email`, `phone`, `address`) and role metadata; only `uid == request.auth.uid` or verified admin (`goleakaelie2@gmail.com` / `admins/{uid}`) may read. Users cannot escalate their `status` (`suspended`/`banned`) or forge another user's `uid`.
2. `professionals/{proId}` may only be created/updated by `ownerId == request.auth.uid` or admin, and `verificationStatus` can only transition to `verified`/`rejected` by an admin.
3. `bookings/{bookingId}` requires an atomic sibling `booking_slots/{slotKey}` write on creation (`existsAfter`) so double bookings on the same professional, date, and hour are rejected.
4. `animal_medical_records/{recordId}` is confidential: readable only by `vetId`, `ownerId`, or admin, and writable only by `vetId` or admin.
5. `payments/{paymentId}` never stores secret PINs or full card numbers and cannot be forged for another user (`clientId == request.auth.uid`).
6. `conversations/{convId}/messages/{msgId}` enforces Master Gate `get()` on the parent conversation to guarantee only participants (`clientId` or `proOwnerId`) can read or write messages.
7. `reviews/{reviewId}` enforces `authorId == request.auth.uid`, integer rating `1..5`, and prevents arbitrary spoofing of another author.
8. `admin_logs/{logId}` is append-only for admins and strictly unreadable/unwritable by non-admins.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated read of private user PII**: `GET /users/victimUid` with `auth == null`.
2. **Self-assigned admin / status bypass**: `UPDATE /users/attackerUid` changing `status` to `active` when `banned`, or injecting shadow key `isAdmin: true`.
3. **Forged professional profile**: `CREATE /professionals/pro1` with `ownerId: "otherUserUid"`.
4. **Shadow verification escalation**: `UPDATE /professionals/myPro` setting `verificationStatus: "verified"` as non-admin owner.
5. **Double-booking slot bypass**: `CREATE /bookings/b2` without atomic `booking_slots/{slotKey}` creation.
6. **Unauthorized booking status jump**: Client trying to `UPDATE /bookings/b1` to `status: "accepted"`.
7. **Unauthorized medical record access**: Non-owner, non-vet user attempting `GET /animal_medical_records/rec1`.
8. **Client writing medical record**: Client attempting `CREATE /animal_medical_records/rec2` with `vetId: "otherVetUid"`.
9. **Chat eavesdropping**: Third-party user reading `GET /conversations/c1/messages/m1`.
10. **Review spoofing & out-of-range rating**: `CREATE /reviews/r1` with `rating: 99` or `authorId: "victimUid"`.
11. **Non-admin reading moderation reports / admin logs**: `LIST /admin_logs` or `LIST /reports` by a regular client.
12. **ID poisoning**: `CREATE /favorites/<<1500-char-invalid-id>>` failing `isValidId()`.
