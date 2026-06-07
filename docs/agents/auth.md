# docs/agents/auth.md

Read before touching signup, .edu verification, JWT, or the 3-listing gate.
Parent: [`AGENTS.md`](../../AGENTS.md).

## The two gates

Dumped has **two** separate "are you allowed" checks. Don't conflate them.

1. **Account gate (.edu email).** You can only sign up with a college email
   whose domain matches a row in `campuses`. This decides *which campus* you
   belong to.
2. **Verification gate (3 listings).** Even after signup you're an unverified
   user. You unlock the app by posting 3 listings. Posting #3 sets
   `users.is_verified = true`. This is the product's core viral mechanic.

## Signup + .edu flow

1. Mobile calls `POST /auth/verify-email` with the email **before** creating the
   account. The backend extracts the domain (everything after `@`, lowercased)
   and looks it up in `campuses.email_domain`.
   - No match → `400` with the exact brand string:
     `"Hmm, your school isn't on here yet. We're working on it."`
   - Match → returns the `campus_id` (and campus name) so the client can show
     "Welcome, <School>" and proceed.
2. Mobile creates the Supabase Auth user (email signup) via `lib/supabase.ts`.
   Supabase sends the confirmation email. The `campus_id` (from step 1) and a
   generated `username` are stashed in local storage.
3. On the first authenticated load, `lib/profile.ts:ensureProfile()` creates the
   `users` row client-side if missing (id = `auth.uid()`, stashed `campus_id` +
   `username`). This uses the **`users_insert_self`** RLS policy
   (`auth.uid() = id`), so it works with the anon key and also covers the
   email-confirmation delay (no session exists at signup time). Username
   generation lives in `suggestUsername()`.

> Keep the domain check server-side. Never trust a campus_id sent by the client
> for authorization — it only decides which campus row to attach at creation.

## JWT verification (`middleware/auth.js`)

- Reads `Authorization: Bearer <token>`.
- Verifies with Supabase (`supabase.auth.getUser(token)` using the request's
  token). On success, loads the `users` profile row and attaches:
  - `req.user` — the Supabase auth user (id, email)
  - `req.profile` — the `users` row (campus_id, is_verified, is_suspended, …)
- Missing/invalid/expired token → `401` (brand-voiced).
- `is_suspended` → `403` with
  `"you got suspended bestie. email us if you think this is wrong."`

## The 3-listing gate (`middleware/requireVerified.js` + listings service)

- **Counting:** verification is driven by listings that reach an approved state
  (currently any successfully created listing counts; when moderation lands,
  count only `status != 'pending_approval'`). Source of truth is a count of the
  user's qualifying listings, not a separate counter, to avoid drift.
- **Flip:** in the listings service, after a successful create, if the user is
  not yet verified and their qualifying count is now `>= 3`, set
  `is_verified = true` and fire the push
  `"You're in. Your account is now fully unlocked 🎉"`.
- **Enforcement:** `requireVerified` 403s unverified users on gated routes
  (claims, reactions). **Do NOT** apply it to `POST /listings` (that's how they
  get verified) or to reading the feed.
- **UI mirror:** `VerificationGate.tsx` shows the remaining count. It reads
  `is_verified` + listing count from `useAuth()` — keep those in sync with what
  the backend reports.

## RLS interaction

Client-side reads/writes are constrained by RLS using `auth.uid()` (see
`database.md`). The backend uses the service-role key and bypasses RLS, so
authorization for backend-mediated actions is enforced in `auth.js` /
`requireVerified.js` / the service layer — not by RLS. When you add a
backend write, do the ownership/permission check explicitly in the service.

## When you change auth (workflow step 8)

Update this doc. If you touch RLS, update `database.md` too. Any auth footgun →
`known-quirks.md`.
