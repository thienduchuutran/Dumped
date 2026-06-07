-- =============================================================================
-- Dumped — seed data
-- Safe to run repeatedly (idempotent via ON CONFLICT). Run after migrations.
-- =============================================================================

-- Launch campus.
insert into campuses (name, email_domain)
values ('Fitchburg State University', 'students.fitchburgstate.edu')
on conflict (email_domain) do nothing;

-- The single app_config row: death clock starts 30 days out, Drop Zone off.
insert into app_config (id, death_date, drop_zone_active, drop_zone_ends_at)
values (1, now() + interval '30 days', false, null)
on conflict (id) do nothing;
