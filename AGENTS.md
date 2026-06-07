# AGENTS.md — read this first

> You are an AI coding assistant working on **Dumped**. This file is your
> dispatcher. Read it at the start of every session, then **route to the right
> child doc** in `docs/agents/` before you touch code in that domain. Do not
> re-derive conventions by scanning the whole repo — they are written down.

---

## 1. What Dumped is

A viral **free-stuff** social platform for college students. Everything posted
is free and pickup-only. Think *BeReal meets the Craigslist free section, but
unhinged.*

Core mechanics that drive every product decision:

- **The 3-listing gate.** A new user cannot use the app until they post 3 free
  items. Posting your 3rd flips `users.is_verified = true`.
- **Chaos feed.** The feed is ranked by engagement/chaos (`chaos_score`), not
  recency. Reactions, shares, and claim-competition feed the score.
- **Death clock.** A public live countdown to when the app "dies." Every $1
  donated adds 1 day. Updates live for all clients via Supabase Realtime.
- **Drop Zone.** Time-boxed windows where posting gets a badge + ranking boost.

**Brand voice:** casual, self-aware, slightly unhinged broke-college-student
humor — never mean. (See `docs/agents/frontend.md` for the microcopy bible.)

---

## 2. Tech stack & infra map

```
                    ┌──────────────────────────┐
                    │   Mobile (Expo / RN)      │
                    │   Expo Router + NativeWind│
                    └────────────┬──────────────┘
                                 │ HTTPS (axios) + Supabase JS (auth/realtime)
                  ┌──────────────┴───────────────┐
                  │                               │
        ┌─────────▼──────────┐         ┌──────────▼───────────┐
        │  Backend (Node)    │         │  Supabase            │
        │  Express on Railway│◄───────►│  Postgres + Auth     │
        │                    │  service│  + Realtime + RLS    │
        └─────┬───────┬──────┘  role   └──────────────────────┘
              │       │
   presign /  │       │ POST /score, /moderate
   public URL │       │
        ┌──────▼────┐ ┌▼──────────────────────┐
        │ Cloudflare│ │  ML service (FastAPI)  │
        │    R2     │ │  Python on Railway     │
        │  images   │ │  (scaffold, no models) │
        └───────────┘ └────────────────────────┘
```

| Layer            | Tech                                                       |
| ---------------- | ---------------------------------------------------------- |
| Mobile           | React Native + Expo (SDK 51+), Expo Router, NativeWind     |
| Backend          | Node.js + Express, deployed on Railway                     |
| DB / Auth / RT   | Supabase (Postgres + Supabase Auth + Supabase Realtime)    |
| Image storage    | Cloudflare R2 (S3-compatible) — direct mobile→R2 uploads   |
| Push             | Expo Push Notifications                                    |
| ML               | Python + FastAPI on Railway (scaffold only for now)        |
| Repo             | Monorepo: `/mobile`, `/backend`, `/ml-service`, `/supabase`|

---

## 3. Global rules (apply everywhere, no exceptions)

1. **Write in English.** Code, comments, commits, docs.
2. **Service layer over handler.** Route handlers stay thin: validate input,
   call a service, shape the response. Business logic and DB access live in
   `backend/src/services/*`. Never write data-access logic inline in a route.
3. **Explain *why*, not *what*, in comments.** The code already says what it
   does. Comment the non-obvious reason it does it that way.
4. **No hardcoded secrets, ever.** Everything from environment variables. If you
   need a new env var, add it to the root `.env.example` in the same change.
5. **Match the surrounding code.** Naming, file layout, comment density, error
   style. Don't introduce a second way to do something that already has one.
6. **All IDs are UUIDs.** Use the `uuid` package on the backend. Never
   auto-increment integers for entities.
7. **All timestamps are `timestamptz` in UTC.**
8. **Errors never leak.** No stack traces to clients, no unhandled promise
   rejections. Every async route is wrapped and routed through
   `middleware/errorHandler.js`. User-facing error copy follows the brand voice.
9. **Images never touch the backend.** Mobile uploads directly to R2 via a
   presigned URL. The backend only mints the presigned URL and stores the key.
10. **DB access pattern.** The backend talks to Postgres through the Supabase
    JS client (service-role on the server), not a raw `pg` connection. See
    `docs/agents/database.md` for the one exception and why.

---

## 4. Routing table — read the child doc BEFORE working in that area

This is the point of this system: lazy-load only the knowledge you need into
your context window. Find the row that matches the task, open that doc first.

| If the task touches…                                          | Read first                     |
| ------------------------------------------------------------- | ------------------------------ |
| Express routes, middleware, services, push, cron/expiry       | `docs/agents/backend.md`       |
| Mobile screens, components, hooks, NativeWind, navigation     | `docs/agents/frontend.md`      |
| Microcopy / brand voice / user-facing strings                 | `docs/agents/frontend.md`      |
| Schema, migrations, RLS policies, seed data, SQL              | `docs/agents/database.md`      |
| Signup, .edu verification, JWT, the 3-listing gate, RLS auth  | `docs/agents/auth.md`          |
| Feed ranking, chaos_score, moderation, trends, `/ml-service`  | `docs/agents/ml-service.md`    |
| Death clock, donations, Supabase Realtime broadcast           | `docs/agents/realtime.md`      |
| R2 presigned uploads, image keys, public URLs, CORS           | `docs/agents/storage.md`       |
| Railway / Expo build / env vars / deploy / CI                 | `docs/agents/deployment.md`    |
| "Why is X broken / weird?" — gotchas, footguns, past bugs     | `docs/agents/known-quirks.md`  |

If a task spans multiple rows, read each relevant doc before coding.

---

## 5. Feature workflow — strict order

Build any new feature in this order. Each step depends on the one before it.

1. **Test** — write/sketch the test or the manual check that proves it works.
2. **Model / schema** — migration + RLS in `supabase/` if data shape changes.
3. **Repository / data access** — the Supabase queries (in a service).
4. **Service** — business logic in `backend/src/services/`.
5. **Handler** — the thin route handler in `backend/src/routes/`.
6. **Route** — wire the handler into the router + apply middleware.
7. **UI** — the mobile screen/component that consumes it.
8. **Docs** — update the relevant `docs/agents/*.md` **in the same change**.

Skipping straight to the handler or the UI is the #1 way this codebase rots.

---

## 6. Phased-plan rule (the scratchpad)

**Any change touching more than 2 files** must start with a short written plan,
phased **DB → Backend → Frontend → Display**, with a table before you write code:

| File | Change | Why |
| ---- | ------ | --- |
| `supabase/migrations/00X_*.sql` | add `foo` column | … |
| `backend/src/services/bar.js`   | read/write `foo` | … |
| `mobile/components/Baz.tsx`      | render `foo`     | … |

Put the plan in your response (or a scratch note) and follow it. This keeps
multi-layer changes coherent and reviewable for a two-person team.

---

## 7. Self-documentation rule (how this system stays alive)

The docs route you → you do the work → **you update the docs in the same
change.** That feedback loop is mandatory, not optional:

- Solved a confusing bug or hit a footgun? Write it into
  `docs/agents/known-quirks.md` **and** add a routing hint in §4 if it's a new
  area. The system teaches itself so the next agent doesn't re-debug it.
- Added an endpoint, env var, table, or component pattern? The matching child
  doc gets updated in the same commit (workflow step 8).
- If a doc told you something wrong, fix the doc. Stale docs are worse than no
  docs.

A doc update is part of "done." A change that ships code but not the doc is
incomplete.

---

## 8. Repo layout quick reference

```
dumped/
├── AGENTS.md              ← you are here (dispatcher)
├── docs/agents/           ← child docs, one per domain
├── mobile/                ← Expo React Native app
├── backend/               ← Node.js Express API
├── ml-service/            ← Python FastAPI (scaffold)
├── supabase/              ← SQL migrations + seed
├── .env.example           ← every required env var, documented
├── docker-compose.yml     ← local postgres + redis
└── README.md              ← human setup guide
```
