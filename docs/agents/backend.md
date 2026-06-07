# docs/agents/backend.md

Read this before touching anything in `/backend`. Parent: [`AGENTS.md`](../../AGENTS.md).

## Layout

```
backend/src/
├── index.js                 # entry: express app, mounts routers, starts cron
├── config/
│   ├── supabase.js          # service-role client (server-side, bypasses RLS)
│   └── r2.js                # S3-compatible client pointed at Cloudflare R2
├── middleware/
│   ├── auth.js              # verifies Supabase JWT, attaches req.user + req.profile
│   ├── requireVerified.js   # 403s users who haven't posted 3 listings
│   ├── rateLimiter.js       # express-rate-limit presets
│   └── errorHandler.js      # central error → branded JSON, + asyncHandler wrapper
├── routes/                  # thin handlers only
└── services/                # all business logic + DB access
```

## Non-negotiable conventions

- **Thin handlers, fat services.** A route handler validates input, calls a
  service, returns the shaped response. No Supabase queries inside a route file.
- **Every async handler is wrapped.** Use `asyncHandler` from
  `middleware/errorHandler.js` so rejections route to the error handler. Never
  leave a bare `async (req,res) =>` on a route.
- **Throw `ApiError`, don't `res.status().json()` from deep code.** Services
  throw `new ApiError(status, userMessage)`; the error handler formats it. This
  keeps error copy consistent and on-brand.
- **Service-role client = full DB power.** `config/supabase.js` uses the
  service-role key and bypasses RLS. That's intentional — the backend is
  trusted and does its own authorization in middleware/services. Never expose
  the service-role key to the client or log it.
- **UUIDs from the `uuid` package** for any ID we generate server-side.

## Error shape (what clients always get)

```json
{ "error": { "message": "that didn't work lol. try again?", "code": "BAD_INPUT" } }
```

`message` is always brand-voiced and safe to show a user. Never put a stack
trace, SQL, or internal detail in `message`. Real detail goes to the server log.

## Auth flow on a protected route

```
auth (verify JWT, load profile) → [rateLimiter] → [requireVerified] → handler
```

- `auth.js` reads `Authorization: Bearer <jwt>`, verifies it against Supabase,
  loads the `users` row into `req.profile`. Missing/invalid token → 401.
- `requireVerified.js` 403s if `req.profile.is_verified` is false. Apply it only
  to routes gated behind the 3-listing rule (claiming, reacting, etc.), NOT to
  posting listings (that's how they get verified) or reading the feed.

## Endpoints (current)

| Method | Path                    | Auth | Notes |
| ------ | ----------------------- | ---- | ----- |
| POST   | `/auth/verify-email`    | no   | checks `.edu` domain against `campuses` |
| GET    | `/feed`                 | yes  | ranked feed; `?cursor=&category=&drop_zone_only=` |
| POST   | `/listings`             | yes  | create; 3rd approved → verify + push |
| GET    | `/listings/:id`         | yes  | detail w/ images, reactions, claims count |
| PATCH  | `/listings/:id`         | yes  | owner only |
| DELETE | `/listings/:id`         | yes  | owner only (soft-delete → status='removed') |
| POST   | `/reactions`            | yes+ | add emoji reaction |
| DELETE | `/reactions`            | yes+ | remove own reaction |
| POST   | `/claims`               | yes+ | request to pick up |
| PATCH  | `/claims/:id`           | yes+ | accept/complete/cancel (owner or claimer) |
| GET    | `/images/presign`       | yes  | `?filename=&contentType=` → R2 PUT url |
| GET    | `/users/:id`            | yes  | public profile |
| PATCH  | `/users/me`             | yes  | update own profile |
| GET    | `/dropzone/status`      | yes  | active?, time left, window listings |
| POST   | `/dropzone/post`        | yes  | post a listing flagged is_drop_zone |
| GET    | `/donations/clock`      | no   | death clock state |
| POST   | `/donations`            | no*  | record donation, extend clock, broadcast |

`yes+` = also requires `requireVerified`. `no*` = currently open; gate behind a
webhook secret before real money flows (see `known-quirks.md`).

## Services

- `feedRanker.js` — calls the ML `/score` endpoint; **falls back to recency**
  if ML is down or slow (timeout). The feed must never 500 because ML is down.
- `expiryWorker.js` — `node-cron` job; flips `active` listings past
  `expires_at` to `status='expired'`. Started from `index.js`.
- `pushNotifier.js` — sends Expo push via `expo-server-sdk`. Best-effort: a push
  failure never fails the request that triggered it (log and move on).

## When you add an endpoint (workflow step 8)

Add the row to the table above and, if it's a new domain, a routing hint in
`AGENTS.md` §4. If it introduced a footgun, log it in `known-quirks.md`.
