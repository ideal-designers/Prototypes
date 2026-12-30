-- Usability audits that are running in the cloud right now, or whose last run failed.
-- One row per prototype; it is deleted when the report is published.
-- Only the server (service-role key) touches this table; anon gets no access.
--
-- Run once: Supabase Dashboard → SQL Editor → New query → paste → Run. Safe to re-run.

create table if not exists prototype_audit_runs (
  slug         text        primary key,
  status       text        not null default 'running' check (status in ('running', 'failed')),
  reason       text        not null default 'manual' check (reason in ('manual', 'new-version')),
  started_at   timestamptz not null default now(),
  requested_by text,                               -- work email; null for a new version
  error        text
);

alter table prototype_audit_runs enable row level security;   -- no policies: anon/authenticated see nothing
revoke all on table prototype_audit_runs from anon, authenticated;
grant all on table prototype_audit_runs to service_role;
