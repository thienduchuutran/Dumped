# docs/agents/database.md

Read before touching schema, migrations, RLS, or seed. Parent: [`AGENTS.md`](../../AGENTS.md).

## Where it lives

```
supabase/
├── migrations/001_initial_schema.sql   # tables + indexes + RLS policies
└── seed.sql                            # 1 campus + app_config single row
```

Migrations are **append-only and ordered**: `001_`, `002_`, … Never edit a
migration that has already run anywhere. Schema change = new migration file.

## Tables (see migration for full DDL)

`campuses`, `users`, `listings`, `listing_images`, `reactions`, `claims`,
`events`, `donations`, `app_config`.

Conventions baked into the schema:

- **UUID PKs** via `gen_random_uuid()` (pgcrypto). No serial/identity PKs.
- **`timestamptz` everywhere**, default `now()` (UTC).
- **`users.id` references `auth.users.id`** — the app profile is 1:1 with the
  Supabase Auth user. A row is created here after signup (see `auth.md`).
- **`app_config` is a forced single row**: `id integer PK default 1 check
  (id = 1)`. The death clock and Drop Zone flags live here.
- **`events` is append-only** — the ML feature store. Backend inserts; nobody
  updates or deletes. No SELECT RLS (backend reads with service role).

## Enumerated text fields (kept as `text` + CHECK, not pg enums)

We use `text` with `CHECK` constraints instead of Postgres enums so values can
evolve without `ALTER TYPE` migrations:

- `listings.category`: `furniture, electronics, textbooks, clothing, dorm, other`
- `listings.condition`: `new, like_new, good, fair, rough`
- `listings.status`: `active, claimed, expired, removed, pending_approval`
- `claims.status`: `requested, accepted, completed, ghosted, cancelled`
- `reactions.emoji`: `💀, 🤯, 👀, 🔥, 😭`
- `events.event_type`: `listing_view, reaction, claim_request, share,
  drop_zone_post, listing_posted`

If you add a value, update the CHECK in a new migration AND this list.

## RLS — on for every table

The **client (anon/auth key)** is constrained by RLS. The **backend
(service-role key)** bypasses RLS entirely — that's why authorization for
backend-mediated writes lives in middleware/services, not only in policies.

| Table          | Policy summary |
| -------------- | -------------- |
| `users`        | read any profile; update only your own (`auth.uid() = id`) |
| `listings`     | read `active` listings on your campus; owner can update/delete |
| `listing_images`| read if you can read the parent listing; owner writes |
| `reactions`    | read all; insert/delete only your own (`auth.uid() = user_id`) |
| `claims`       | claimer reads own; listing owner reads claims on their listings |
| `events`       | authenticated INSERT only; **no SELECT** policy (backend reads) |
| `donations`    | INSERT open; SELECT open (public leaderboard) |
| `app_config`   | SELECT open; writes via service role only (no client write policy) |

"Same campus" is enforced by comparing `listings.campus_id` to the requesting
user's `users.campus_id` in the policy. Keep that join cheap — `users.campus_id`
is indexed.

## Indexes that matter

- `listings (campus_id, status, chaos_score DESC, created_at DESC)` — the feed
  query's ordering. Don't change feed sort without revisiting this index.
- `reactions (listing_id)`, `claims (listing_id)` — counts per listing.
- `events (created_at)`, `events (listing_id)` — ML feature reads.

## The one raw-SQL exception

`donations` POST extends the death clock. Incrementing
`app_config.death_date` by N days is done with an `rpc()` to a SQL function
(`extend_death_clock(days int)`) so it's atomic, instead of read-modify-write
from JS. The function is defined in the migration. This is the only place we
reach past the plain Supabase query builder — and we still call it via the
client's `.rpc()`, not a raw connection.

## When you change the schema (workflow step 8)

New migration file, update the table list / CHECK lists / RLS table here, and
note any gotcha in `known-quirks.md`.
