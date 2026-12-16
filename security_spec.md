# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Admin-Only Mutations**: Only verified administrators (`request.auth.token.email_verified == true` and either bootstrapped owner email `muokltd@gmail.com` or existing `/admins/{uid}` record) can create, update, or delete `settings`, `categories`, `adoptionOptions`, `puppies`, and `admins`.
2. **Referential Integrity on Puppies**: A `Puppy` document cannot be created or updated with an orphaned `breedId`; `breedId` must exist in `/categories/{breedId}`.
3. **Strict Schema & No Shadow Fields**: Every write enforces `keys().hasAll(...)` and `keys().hasOnly(...)` on create, and `affectedKeys().hasOnly(...)` + full entity validation on update.
4. **Immutable Creation Timestamps**: `createdAt` is locked to `request.time` on creation and cannot be modified on update; `updatedAt` must equal `request.time` on both create and update.
5. **Path Hardening & Bounded Strings/Arrays**: All document IDs match `^[a-zA-Z0-9_-]+$` (`<= 128` chars), all strings have bounded lengths, numeric prices/ages/weights are bounded, and `galleryUrls` is capped at 5 items.
6. **Public Catalog Read Separation**: Visitors can read `settings/store`, `categories`, `adoptionOptions`, and `puppies`, while `admins` is strictly readable/writable only by verified admins.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Puppy Creation**: Anonymous visitor attempts `create /puppies/p1` -> `PERMISSION_DENIED`.
2. **Unverified Email Admin Spoof**: Signed-in user with `email: 'muokltd@gmail.com'` and `email_verified: false` attempts `update /settings/store` -> `PERMISSION_DENIED`.
3. **Non-Admin Category Creation**: Signed-in verified regular user attempts `create /categories/c1` -> `PERMISSION_DENIED`.
4. **Self-Assigned Admin Escalation**: Non-admin signed-in user attempts `create /admins/{theirUid}` with `{ role: 'admin' }` -> `PERMISSION_DENIED`.
5. **Orphaned Breed Reference**: Admin attempts `create /puppies/p2` with `breedId: 'nonexistent-breed'` -> `PERMISSION_DENIED`.
6. **Shadow Field Injection on Create**: Admin attempts `create /categories/c2` with extra field `isFeatured: true` -> `PERMISSION_DENIED`.
7. **Shadow Field Injection on Update**: Admin attempts `update /puppies/p1` adding unknown key `secretDiscount: 99` -> `PERMISSION_DENIED`.
8. **Path ID Poisoning**: Admin attempts `create /puppies/` with 200-char or invalid-character ID `bad$id!` -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: Admin attempts `create /categories/c3` with backdated `createdAt` != `request.time` -> `PERMISSION_DENIED`.
10. **Immutable `createdAt` Tampering**: Admin attempts `update /puppies/p1` altering `createdAt` -> `PERMISSION_DENIED`.
11. **Unbounded Gallery Array Flood**: Admin attempts `create /puppies/p3` with `galleryUrls` containing 8 URLs (`> 5`) or non-string element -> `PERMISSION_DENIED`.
12. **Negative Price / Invalid Enum**: Admin attempts `create /puppies/p4` with `priceUsd: -50` or `status: 'Free'` -> `PERMISSION_DENIED`.
