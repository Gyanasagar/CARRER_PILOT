# CareerChoice OS — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Per-User Isolation:** Every private record (`/users/{userId}`, `/workspace`, `/milestones`, `/applications`, `/resumeTracks`, `/caseStudies`) is readable, listable, writable, and deletable ONLY by the verified authenticated user whose `request.auth.uid == userId`.
2. **Email Verification Mandate:** All private reads/writes and public portfolio mutations require `request.auth.token.email_verified == true`.
3. **Zero Privilege Escalation:** Clients cannot set `plan` to anything other than `'Starter'` on create and cannot modify `plan`, `uid`, `ownerId`, or `createdAt` on update.
4. **Master Gate Integrity:** Subcollection document creation under `/users/{userId}/...` requires the parent `/users/{userId}` account document to exist.
5. **Public Portfolio PII & Salary Stripping:** `/publicPortfolios/{slug}` allows exact `get` only (no `list` to prevent scraping) and uses strict `keys().hasOnly(...)` so `salary`, `ctc`, `email`, or `phone` fields are mathematically rejected.
6. **Temporal Integrity:** `createdAt` and `updatedAt` must equal `request.time` on create; `updatedAt` must equal `request.time` on update and `createdAt` is immutable.
7. **Volumetric Bounds:** Every ID matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every string has explicit `.size()` limits, and every list has explicit `.size()` limits.
8. **No Shadow Fields:** Every `create` enforces `hasAll` + `hasOnly`, and every `update` uses named Action branches with `affectedKeys().hasOnly(...)` wrapped by `isValid[Entity]`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Read:** User B (`uid_b`) reads `/users/uid_a/milestones/m1` -> `PERMISSION_DENIED`.
2. **Cross-Tenant List:** User B queries `/users/uid_a/applications` -> `PERMISSION_DENIED`.
3. **Unverified Spoof:** User A with `email_verified: false` writes `/users/uid_a` -> `PERMISSION_DENIED`.
4. **Self-Upgrade Plan:** User A creates `/users/uid_a` with `{ "plan": "Pro" }` -> `PERMISSION_DENIED`.
5. **Plan Tampering on Update:** User A updates `/users/uid_a` changing `plan` -> `PERMISSION_DENIED`.
6. **Shadow Field Injection:** User A creates `/users/uid_a/workspace/main` with extra field `{ "isAdmin": true }` -> `PERMISSION_DENIED`.
7. **Public Portfolio Salary Leak:** User A publishes `/publicPortfolios/alex` containing `{ "salary": 45 }` -> `PERMISSION_DENIED`.
8. **Public Portfolio Email Leak:** User A publishes `/publicPortfolios/alex` containing `{ "email": "a@b.com" }` -> `PERMISSION_DENIED`.
9. **Public Portfolio Scraping:** Anonymous visitor executes `list` on `/publicPortfolios` -> `PERMISSION_DENIED`.
10. **Slug Hijack:** User B updates `/publicPortfolios/alex` owned by User A -> `PERMISSION_DENIED`.
11. **ID Poisoning:** User A writes `/users/uid_a/milestones/` with a 500-char ID or `../bad` -> `PERMISSION_DENIED`.
12. **Client Timestamp Forgery / Value Poisoning:** User A updates milestone with `updatedAt: "1999-01-01"` or `company: <2000-char string>` -> `PERMISSION_DENIED`.
