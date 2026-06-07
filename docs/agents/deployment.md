# docs/agents/deployment.md

Read before touching Railway config, Expo builds, env vars, or deploy.
Parent: [`AGENTS.md`](../../AGENTS.md).

## Topology

- **Backend** → Railway service (Node). Root `backend/`. Reads all env from
  Railway variables. Health check at `GET /health`.
- **ML service** → separate Railway service (Python). Root `ml-service/`.
  Health check at `GET /health`.
- **Supabase** → hosted Supabase project (DB + Auth + Realtime). Not on Railway.
- **R2** → Cloudflare. Not on Railway.
- **Mobile** → built/distributed via **EAS** (Expo Application Services), not a
  server deploy.

Each Railway service has its own `railway.json` (build/start/health). They are
**two independent deploys** from the same monorepo — set the service root dir in
the Railway dashboard so each only builds its own folder.

## Env vars per service (see root `.env.example` for the full list)

| Service    | Needs |
| ---------- | ----- |
| backend    | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `JWT_SECRET`, all `R2_*`, `ML_SERVICE_URL`, `EXPO_ACCESS_TOKEN`, `PORT` |
| ml-service | `ML_PORT` (Railway injects `PORT`; bind to it) |
| mobile     | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_API_URL` (baked at build time) |

> `EXPO_PUBLIC_*` vars are **embedded in the client bundle** — they are public
> by definition. Never put a service-role key or any secret behind an
> `EXPO_PUBLIC_` name. Secrets live only on the backend.

## Port binding gotcha (both Railway services)

Railway injects `PORT`. The app **must** bind `process.env.PORT` (Node) /
`$PORT` (uvicorn), not a hardcoded port, or the health check fails and the
deploy is marked unhealthy. The `railway.json` start commands handle this; don't
hardcode 3000/8000 in the start command.

## Deploy order on a schema change

DB first, then code. Run the new migration against Supabase **before** deploying
backend code that depends on it, or the live backend errors against an old
schema. (`backend` `db:migrate` script applies migrations via the Supabase CLI.)

## Mobile builds

- Dev: `npx expo start`.
- Production: `eas build -p ios` / `-p android`. EAS reads `EXPO_PUBLIC_*` from
  the EAS environment / `eas.json`, so set them there for release builds — not
  just in your local shell.

## When you change deploy (workflow step 8)

Update this doc and the README deploy section together. New env var → root
`.env.example` AND the per-service table above.
