-- Test links for prototypes — created from the dashboard ("Share for testing"),
-- checked by middleware.js, managed by api/share-links.js with the service-role key.
-- The browser never reads this table directly, so anon gets no access.
--
-- Run once: Supabase Dashboard → SQL Editor → New query → paste → Run.
-- Safe to re-run.

create table if not exists share_links (
  id          uuid        primary key default gen_random_uuid(),
  token       text        not null unique,          -- the secret part of /s/<token>
  path        text        not null,                 -- the one route it opens, e.g. /checklist-matching
  title       text        not null default '',
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  revoked_at  timestamptz                            -- set by "Deactivate"
);

create index if not exists share_links_path on share_links (path, expires_at desc);

alter table share_links enable row level security;   -- no policies: anon/authenticated see nothing

grant all on table share_links to service_role;

-- Who created the link (work email from the sign-in, or 'team-password')
alter table share_links add column if not exists created_by text;
