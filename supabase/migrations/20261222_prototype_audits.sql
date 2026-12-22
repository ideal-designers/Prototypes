-- Usability audits of prototypes — published by scripts/proto-audit.js, read by the dashboard.
-- Kept here and not in the repo because the GitHub repo is public.
-- Only api/audits.js (service-role key) touches this table; anon gets no access.
--
-- Run once: Supabase Dashboard → SQL Editor → New query → paste → Run. Safe to re-run.

create table if not exists prototype_audits (
  id          uuid        primary key default gen_random_uuid(),
  slug        text        not null,
  created_at  timestamptz not null default now(),
  created_by  text,                                 -- work email of whoever published it
  esq         int         not null check (esq between 0 and 100),
  source_hash text        not null,                 -- prototype code the audit looked at (scripts/proto-dir.js)
  report      jsonb       not null
);

create index if not exists prototype_audits_slug on prototype_audits (slug, created_at desc);

alter table prototype_audits enable row level security;   -- no policies: anon/authenticated see nothing
revoke all on table prototype_audits from anon, authenticated;
grant all on table prototype_audits to service_role;
