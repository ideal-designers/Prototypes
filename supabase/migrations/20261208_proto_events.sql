-- Prototype view tracking — the tracker (src/app/services/tracker.service.ts) writes here,
-- the dashboard /stats page and the heatmap read from it.
-- On prod this table was never created, so no events were stored before this migration.
--
-- Run once: Supabase Dashboard → SQL Editor → New query → paste → Run.
-- Safe to re-run (everything is "if not exists" / "or replace").

create table if not exists proto_events (
  id           bigserial   primary key,
  created_at   timestamptz not null default now(),
  session_id   text        not null,          -- one per page load of the app
  visitor_id   text,                          -- anonymous random id kept in the browser's localStorage
  proto_slug   text        not null,
  event_type   text        not null check (event_type in ('page_view','click','scroll','task_complete','task_fail')),
  x            numeric(6,2),                  -- % of viewport width (0–100)
  y            numeric(6,2),                  -- % of viewport height (0–100)
  vw           int,
  vh           int,
  scroll_depth int,                           -- 25 / 50 / 75 / 100
  label        text,                          -- data-track attribute value
  meta         jsonb
);

-- Older copies of the table (from supabase/schema.sql) have no visitor_id yet
alter table proto_events add column if not exists visitor_id text;

create index if not exists proto_events_slug_type on proto_events (proto_slug, event_type);
create index if not exists proto_events_session   on proto_events (session_id);
create index if not exists proto_events_created   on proto_events (created_at desc);

-- Projects with "auto-expose new tables" off don't grant API roles on new tables —
-- without these the REST API can't see the table at all (404 PGRST205)
grant select, insert on proto_events to anon, authenticated;
grant usage, select on sequence proto_events_id_seq to anon, authenticated;

-- Row-level security: the site (anon key) may insert events and read them (heatmap)
alter table proto_events enable row level security;

drop policy if exists "anon insert" on proto_events;
create policy "anon insert" on proto_events for insert to anon with check (true);

drop policy if exists "anon select" on proto_events;
create policy "anon select" on proto_events for select to anon using (true);

-- Per-prototype totals for the /stats page — one row per prototype
create or replace view proto_view_stats
with (security_invoker = true) as
select
  proto_slug,
  count(*)                          as views,
  count(distinct coalesce(visitor_id, session_id)) as visitors,
  count(distinct session_id)        as sessions,
  min(created_at)                   as first_view,
  max(created_at)                   as last_view
from proto_events
where event_type = 'page_view'
group by proto_slug;

grant select on proto_view_stats to anon, authenticated;

-- Make the REST API see the new table/view right away
notify pgrst, 'reload schema';
