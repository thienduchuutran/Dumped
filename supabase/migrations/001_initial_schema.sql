-- =============================================================================
-- Dumped — initial schema
-- Migration 001. Append-only: never edit this file once it has run anywhere;
-- make a new 00X_*.sql instead.
--
-- Conventions (see docs/agents/database.md):
--   * UUID primary keys via gen_random_uuid() (pgcrypto)
--   * timestamptz everywhere, default now() (UTC)
--   * enumerated fields are text + CHECK (not pg enums) so values can evolve
--   * RLS ON for every table. The client (anon/auth key) is constrained by RLS;
--     the backend uses the service-role key and bypasses RLS by design.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- campuses — one row per school
-- -----------------------------------------------------------------------------
create table if not exists campuses (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  email_domain text not null unique,          -- e.g. 'students.fitchburgstate.edu'
  created_at   timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- users — app profile, 1:1 with auth.users
-- -----------------------------------------------------------------------------
create table if not exists users (
  id            uuid primary key references auth.users (id) on delete cascade,
  campus_id     uuid references campuses (id),
  username      text unique not null,
  display_name  text,
  avatar_r2_key text,
  bio           text,
  give_score    integer not null default 0,   -- total free items given away
  karma         integer not null default 0,   -- reactions received on listings
  strike_count  integer not null default 0,   -- no-show strikes
  is_verified   boolean not null default false, -- true after 3 listings approved
  is_suspended  boolean not null default false,
  expo_push_token text,                          -- Expo push token for notifications
  created_at    timestamptz not null default now()
);

create index if not exists idx_users_campus on users (campus_id);

-- -----------------------------------------------------------------------------
-- listings
-- -----------------------------------------------------------------------------
create table if not exists listings (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users (id) on delete cascade,
  campus_id    uuid not null references campuses (id),
  title        text not null,
  description  text,
  category     text not null
                 check (category in ('furniture','electronics','textbooks','clothing','dorm','other')),
  condition    text
                 check (condition is null or condition in ('new','like_new','good','fair','rough')),
  status       text not null default 'active'
                 check (status in ('active','claimed','expired','removed','pending_approval')),
  is_drop_zone boolean not null default false,  -- posted during a Drop Zone window
  view_count   integer not null default 0,
  share_count  integer not null default 0,
  chaos_score  double precision not null default 0.0,  -- ML feed ranking score
  expires_at   timestamptz not null default (now() + interval '30 days'),
  created_at   timestamptz not null default now()
);

-- The feed query orders by this exact tuple; keep them in lockstep.
create index if not exists idx_listings_feed
  on listings (campus_id, status, chaos_score desc, created_at desc);
create index if not exists idx_listings_user on listings (user_id);
create index if not exists idx_listings_expiry on listings (status, expires_at);

-- -----------------------------------------------------------------------------
-- listing_images
-- -----------------------------------------------------------------------------
create table if not exists listing_images (
  id            uuid primary key default gen_random_uuid(),
  listing_id    uuid not null references listings (id) on delete cascade,
  r2_key        text not null,                 -- key only; URL = R2_PUBLIC_URL + key
  display_order integer not null default 0,
  created_at    timestamptz not null default now()
);

create index if not exists idx_listing_images_listing on listing_images (listing_id);

-- -----------------------------------------------------------------------------
-- reactions
-- -----------------------------------------------------------------------------
create table if not exists reactions (
  id         uuid primary key default gen_random_uuid(),
  listing_id uuid not null references listings (id) on delete cascade,
  user_id    uuid not null references users (id) on delete cascade,
  emoji      text not null check (emoji in ('💀','🤯','👀','🔥','😭')),
  created_at timestamptz not null default now(),
  unique (listing_id, user_id, emoji)
);

create index if not exists idx_reactions_listing on reactions (listing_id);

-- -----------------------------------------------------------------------------
-- claims
-- -----------------------------------------------------------------------------
create table if not exists claims (
  id         uuid primary key default gen_random_uuid(),
  listing_id uuid not null references listings (id) on delete cascade,
  claimer_id uuid not null references users (id) on delete cascade,
  status     text not null default 'requested'
               check (status in ('requested','accepted','completed','ghosted','cancelled')),
  message    text,
  created_at timestamptz not null default now()
);

create index if not exists idx_claims_listing on claims (listing_id);
create index if not exists idx_claims_claimer on claims (claimer_id);

-- -----------------------------------------------------------------------------
-- events — append-only ML feature store. Backend inserts; nobody updates.
-- -----------------------------------------------------------------------------
create table if not exists events (
  id         uuid primary key default gen_random_uuid(),
  event_type text not null
               check (event_type in
                 ('listing_view','reaction','claim_request','share','drop_zone_post','listing_posted')),
  user_id    uuid references users (id) on delete set null,
  listing_id uuid references listings (id) on delete set null,
  campus_id  uuid references campuses (id),
  metadata   jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists idx_events_created on events (created_at);
create index if not exists idx_events_listing on events (listing_id);

-- -----------------------------------------------------------------------------
-- donations — append-only ledger feeding the death clock
-- -----------------------------------------------------------------------------
create table if not exists donations (
  id            uuid primary key default gen_random_uuid(),
  amount_cents  integer not null check (amount_cents >= 0),
  days_added    integer not null check (days_added >= 0),
  donor_name    text,
  donor_message text,
  external_ref  text,                          -- GoFundMe / payment reference
  created_at    timestamptz not null default now()
);

create index if not exists idx_donations_created on donations (created_at desc);

-- -----------------------------------------------------------------------------
-- app_config — forced single row of global settings (death clock, drop zone)
-- -----------------------------------------------------------------------------
create table if not exists app_config (
  id                integer primary key default 1 check (id = 1),
  death_date        timestamptz not null,
  drop_zone_active  boolean not null default false,
  drop_zone_ends_at timestamptz,
  updated_at        timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- extend_death_clock — atomic add of N days to the single app_config row.
-- Called via supabase.rpc('extend_death_clock', { days }) so the donations
-- write doesn't do a racy read-modify-write from JS. (database.md: the one
-- place we reach past the plain query builder.)
-- -----------------------------------------------------------------------------
create or replace function extend_death_clock(days integer)
returns timestamptz
language sql
security definer
set search_path = public
as $$
  update app_config
     set death_date = death_date + make_interval(days => days),
         updated_at = now()
   where id = 1
  returning death_date;
$$;

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table campuses       enable row level security;
alter table users          enable row level security;
alter table listings       enable row level security;
alter table listing_images enable row level security;
alter table reactions      enable row level security;
alter table claims         enable row level security;
alter table events         enable row level security;
alter table donations      enable row level security;
alter table app_config     enable row level security;

-- campuses: public read (so signup can show campus name). Writes: service role.
create policy campuses_read on campuses
  for select using (true);

-- users: read any profile; update only your own.
create policy users_read on users
  for select using (true);
create policy users_update_own on users
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy users_insert_self on users
  for insert with check (auth.uid() = id);

-- listings: read active listings on YOUR campus; owner manages own.
create policy listings_read_campus on listings
  for select using (
    status = 'active'
    and campus_id = (select campus_id from users where id = auth.uid())
  );
create policy listings_owner_all on listings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- listing_images: readable if you can read the parent listing; owner writes.
create policy listing_images_read on listing_images
  for select using (
    exists (
      select 1 from listings l
      where l.id = listing_images.listing_id
        and (
          l.user_id = auth.uid()
          or (l.status = 'active'
              and l.campus_id = (select campus_id from users where id = auth.uid()))
        )
    )
  );
create policy listing_images_owner_write on listing_images
  for all using (
    exists (select 1 from listings l where l.id = listing_images.listing_id and l.user_id = auth.uid())
  ) with check (
    exists (select 1 from listings l where l.id = listing_images.listing_id and l.user_id = auth.uid())
  );

-- reactions: read all; insert/delete only your own.
create policy reactions_read on reactions
  for select using (true);
create policy reactions_insert_own on reactions
  for insert with check (auth.uid() = user_id);
create policy reactions_delete_own on reactions
  for delete using (auth.uid() = user_id);

-- claims: claimer reads own; listing owner reads claims on their listings.
create policy claims_read_claimer on claims
  for select using (auth.uid() = claimer_id);
create policy claims_read_owner on claims
  for select using (
    exists (select 1 from listings l where l.id = claims.listing_id and l.user_id = auth.uid())
  );
create policy claims_insert_own on claims
  for insert with check (auth.uid() = claimer_id);

-- events: authenticated INSERT only. No SELECT policy (backend reads via service role).
create policy events_insert_auth on events
  for insert with check (auth.uid() is not null);

-- donations: public insert + public read (leaderboard). See known-quirks: gate
-- the insert behind a payment webhook secret before real money flows.
create policy donations_insert on donations
  for insert with check (true);
create policy donations_read on donations
  for select using (true);

-- app_config: public read; writes via service role only (no client write policy).
create policy app_config_read on app_config
  for select using (true);
