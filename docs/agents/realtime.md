# docs/agents/realtime.md

Read before touching the death clock, donations, or Supabase Realtime.
Parent: [`AGENTS.md`](../../AGENTS.md).

## The death clock, end to end

A public countdown to when the app "dies." Every $1 donated adds 1 day. The
whole point is that it updates **live for everyone at once** — so the mechanism
matters.

### State

- `app_config.death_date` (single row) is the source of truth.
- `donations` is the append-only ledger (amount, days_added, donor, message).

### Read path — `GET /donations/clock`

Returns `{ deathDate, daysRemaining, totalDonations, totalDays, recentDonors }`.
`daysRemaining` is derived from `death_date − now()` at read time; the client
then counts down locally each second (see `useDeathClock`).

### Write path — `POST /donations`

1. Insert the donation row (amount_cents, days_added, donor_name?, message?).
2. Extend the clock atomically via the `extend_death_clock(days)` RPC
   (`app_config.death_date += days_added`). Atomic add, not read-modify-write.
3. **Broadcast** on Realtime channel `death-clock` with the new death date and
   the donation summary, so every connected client updates instantly.

> Order matters: write to the DB first, broadcast second. The broadcast is a
> notification, not the source of truth — a client that missed it recovers on
> next `GET /donations/clock`.

### Broadcast payload (channel `death-clock`)

```json
{ "type": "death_extended",
  "deathDate": "2026-08-01T00:00:00Z",
  "daysAdded": 5,
  "donorName": "anon",
  "donorMessage": "stay alive king" }
```

## Client side — `useDeathClock()` + `DeathClock.tsx`

- `useDeathClock()` does two things: (1) fetches initial state from
  `GET /donations/clock`, (2) subscribes to the `death-clock` channel and
  updates `deathDate` on `death_extended`. It also runs a 1s local timer so the
  Xd Xh Xm display ticks down smoothly without polling.
- `DeathClock.tsx` renders `💀 App dies in Xd Xh Xm`, pinned atop the feed. On a
  broadcast (death date jumps up), it plays a brief highlight animation so the
  user *sees* the clock gain time. Tap → donation screen.

## Supabase config gotcha

Realtime **broadcast** doesn't require table replication. But if you ever switch
to listening for `postgres_changes` on `app_config`/`donations`, you must enable
Realtime for those tables in the Supabase dashboard (Database → Replication).
The README setup step covers enabling it. See `known-quirks.md` if live updates
"work in dev but not prod" — it's almost always this toggle or RLS on the table.

## When you change realtime (workflow step 8)

Update the channel name / payload shape here and in both the backend broadcaster
and `useDeathClock`. Keep the three in lockstep.
