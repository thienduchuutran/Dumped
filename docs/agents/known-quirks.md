# docs/agents/known-quirks.md

The self-healing memory. When you solve a confusing bug or hit a footgun,
**add an entry here in the same change** (AGENTS.md §7), and add a routing hint
to AGENTS.md §4 if it's a new area. Newest first.

Entry format:

```
## <short title>
**Symptom:** what you observed.
**Cause:** the real reason.
**Fix / rule:** what to do (and what NOT to do) going forward.
```

---

## Seeded quirks (things the skeleton already knows will bite)

## R2 PUT fails on device but presign succeeds
**Symptom:** `GET /images/presign` returns fine, the direct `PUT` from the app
fails with an opaque network/CORS error.
**Cause:** the R2 bucket has no (or wrong) CORS policy allowing `PUT` from the
app origin.
**Fix / rule:** set the bucket CORS JSON from the README R2 step. The PUT must
send the **same `Content-Type`** that was passed to the presign call, or the
signature mismatches. See `storage.md`.

## Death clock updates in dev, not in prod
**Symptom:** the live counter ticks for you locally but other clients don't see
a donation extend it.
**Cause:** usually (a) Realtime not enabled for the channel/table in the
Supabase dashboard, or (b) the backend broadcast fired before the DB write
committed.
**Fix / rule:** broadcast **after** the DB write + RPC. Enable Realtime in
Supabase (Database → Replication) if you moved from broadcast to
`postgres_changes`. See `realtime.md`.

## Feed 500s when ML service is down
**Symptom:** `GET /feed` errors whenever `/ml-service` is unreachable.
**Cause:** treating the ML `/score` call as a hard dependency.
**Fix / rule:** `feedRanker.js` must time out fast and fall back to recency
ordering. ML is an enhancement, never required for the feed to render. See
`ml-service.md`.

## Backend "ignores" RLS
**Symptom:** a query from the backend returns rows you expected RLS to hide.
**Cause:** the backend uses the **service-role** key, which bypasses RLS by
design.
**Fix / rule:** never rely on RLS for backend-mediated authorization. Check
ownership/permission explicitly in the service. RLS protects the *client* key
only. See `auth.md` / `database.md`.

## Railway deploy marked unhealthy immediately
**Symptom:** build succeeds, deploy goes unhealthy / restarts.
**Cause:** app bound a hardcoded port instead of `process.env.PORT` / `$PORT`,
so the health check can't reach it. Or the wrong service root dir built the
wrong folder.
**Fix / rule:** bind the injected `PORT`; set each service's root dir in
Railway. See `deployment.md`.

## `EXPO_PUBLIC_*` leak
**Symptom:** a secret ends up readable in the shipped app bundle.
**Cause:** naming a secret with the `EXPO_PUBLIC_` prefix — Expo embeds every
such var in the client bundle.
**Fix / rule:** only the anon key + public URLs get `EXPO_PUBLIC_`. Service-role
key and JWT secret live on the backend only. See `deployment.md`.

## `/donations` is currently unauthenticated
**Symptom:** anyone can POST a donation and extend the clock.
**Cause:** scaffold has the endpoint open so the flow is testable before
payments are wired.
**Fix / rule:** before real money flows, gate `POST /donations` behind the
payment provider's webhook signature (GoFundMe/Stripe). Do not ship public
money-affecting writes. Tracked here until done.
