# Dumped

Free-stuff social platform for college students. Everything is free, pickup
only. Post 3 things to unlock your account. The feed is ranked by chaos. There's
a public death clock that everyone can keep alive with $1 = 1 day.

> 🤖 **Working on this with an AI assistant?** Start at [`AGENTS.md`](./AGENTS.md).
> It's the dispatcher: global rules + a routing table to the per-domain docs in
> [`docs/agents/`](./docs/agents/). Read the relevant child doc before coding in
> that area.

---

## Monorepo layout

```
dumped/
├── mobile/        # Expo React Native app (Expo Router + NativeWind)
├── backend/       # Node.js + Express API (Railway)
├── ml-service/    # Python + FastAPI (Railway) — scaffold, no models yet
├── supabase/      # SQL migrations + seed
├── docs/agents/   # AI-assistant domain docs (see AGENTS.md)
├── AGENTS.md      # AI-assistant entry point / dispatcher
├── .env.example   # every required env var, documented
└── docker-compose.yml  # local postgres + redis (optional)
```

## Architecture at a glance

- **Mobile** talks to **Supabase** directly for **auth + realtime**, and to the
  **backend** for everything else (REST via axios).
- **Backend** owns business logic + DB access (Supabase service-role client),
  mints **R2** presigned upload URLs, and calls the **ML service** for feed
  scoring (with a recency fallback).
- **Images** upload **directly from the app to R2** — never through the backend.
- **Death clock** updates live for all clients via a Supabase Realtime broadcast.

Full diagram + conventions: [`AGENTS.md`](./AGENTS.md).

---

## 1. Clone

```bash
git clone <your-repo-url> dumped
cd dumped
cp .env.example .env   # then fill in values as you complete the steps below
```

Each service also has its own `.env.example` (`backend/`, `mobile/`). Copy those
to `.env` in the respective folders.

## 2. Supabase (database + auth + realtime)

1. Create a project at [supabase.com](https://supabase.com).
2. **Run migrations + seed.** Easiest with the Supabase CLI:
   ```bash
   npm i -g supabase
   supabase link --project-ref <your-project-ref>
   supabase db push          # applies supabase/migrations/*
   psql "<your-connection-string>" -f supabase/seed.sql   # seeds campus + app_config
   ```
   (Or paste `supabase/migrations/001_initial_schema.sql` then `supabase/seed.sql`
   into the SQL editor.)
3. **Enable Realtime** for `app_config` and `donations`
   (Dashboard → Database → Replication). The death clock uses a broadcast
   channel, but enable these so `postgres_changes` works if you switch later.
4. **Enable Email auth** (Dashboard → Authentication → Providers → Email). Use
   Supabase's built-in email for now; add custom SMTP before launch. For local
   dev you may want to **disable email confirmation** so a session exists right
   after signup (Authentication → Settings).
5. Grab your keys (Settings → API): `URL`, `anon` key, `service_role` key, and
   the `JWT Secret`. Put them in the env files:
   - backend: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `JWT_SECRET`
   - mobile: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`

## 3. Cloudflare R2 (images)

1. Create a bucket (e.g. `dumped-images`) in the Cloudflare dashboard.
2. Create an **API token** (R2 → Manage API Tokens) with **read + write** to
   that bucket. Note the Access Key ID + Secret.
3. Enable **public access** (R2 → bucket → Settings → Public access) or attach a
   custom domain. That URL is your `R2_PUBLIC_URL`.
4. Set the **CORS policy** on the bucket so the app can `PUT` directly:
   ```json
   [
     {
       "AllowedOrigins": ["*"],
       "AllowedMethods": ["PUT", "GET"],
       "AllowedHeaders": ["Content-Type"],
       "ExposeHeaders": ["ETag"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
   > Tighten `AllowedOrigins` before production. Missing/wrong CORS is the #1
   > cause of "presign works but upload fails" — see
   > [`docs/agents/known-quirks.md`](./docs/agents/known-quirks.md).
5. Fill the backend env: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`,
   `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`.

## 4. Backend (local dev)

```bash
cd backend
npm install
cp .env.example .env   # fill in Supabase + R2 + ML_SERVICE_URL
npm run dev            # http://localhost:3000  (health: GET /health)
```

`npm run db:migrate` applies the SQL migrations via the Supabase CLI (requires
`supabase link` first).

## 5. Mobile (local dev)

```bash
cd mobile
npm install
cp .env.example .env   # EXPO_PUBLIC_SUPABASE_URL/_ANON_KEY + EXPO_PUBLIC_API_URL
npx expo start
```

> On a physical device, set `EXPO_PUBLIC_API_URL` to your machine's LAN IP
> (e.g. `http://192.168.x.x:3000`), not `localhost`.

Fonts (`SpaceGrotesk-Bold`, `Inter-Regular`, `JetBrainsMono-Regular`) are
referenced in the theme; drop the `.ttf`s into `mobile/assets/fonts` and load
them with `expo-font` for the full look (the app runs with system fallbacks
without them).

## 6. ML service (local dev)

```bash
cd ml-service
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000               # health: GET /health
```

Point the backend at it: `ML_SERVICE_URL=http://localhost:8000`. If the ML
service is down, the feed automatically falls back to recency ordering.

## 7. Railway deployment

Deploy **backend** and **ml-service** as **two separate services** from this one
repo:

1. New Project → Deploy from repo. Add the service, then set its **root
   directory** (`backend` or `ml-service`) so each only builds its folder.
2. Set env vars per service (see the table in
   [`docs/agents/deployment.md`](./docs/agents/deployment.md)). Both must bind
   the injected `$PORT` — the provided `railway.json` start commands do this.
3. Health checks are configured at `/health` in each `railway.json`.
4. **Run new migrations before deploying** backend code that depends on them.

## 8. Mobile production build (EAS)

```bash
npm i -g eas-cli
cd mobile
eas login
eas build:configure
eas build -p android   # or -p ios
```

Set `EXPO_PUBLIC_*` vars in the EAS environment / `eas.json` so release builds
get them (they're baked in at build time). Never put secrets behind an
`EXPO_PUBLIC_` name — those are embedded in the client bundle.

---

## Optional: local Postgres + Redis

`docker-compose up` brings up a local Postgres (auto-runs the migrations + seed
on first boot) and Redis. This is only for working fully offline; normal dev
points at hosted Supabase (Auth/Realtime aren't replicated here). For the full
local Supabase stack use `supabase start` instead.

## The 3 core mechanics (so you don't break them)

- **3-listing gate** — posting your 3rd listing flips `is_verified`. Don't gate
  `POST /listings` behind verification. See `docs/agents/auth.md`.
- **Chaos feed** — sorted by `chaos_score DESC, created_at DESC`. ML scores it;
  recency is the fallback. See `docs/agents/ml-service.md`.
- **Death clock** — `$1 = 1 day`, atomic clock extension + realtime broadcast.
  See `docs/agents/realtime.md`.
