-- Outreach (admin panel, Outreach tab). Run once in the Supabase SQL editor.
--
-- outreach_runs: one agent run. Source 'local' (a business type + city: Google searches, businesses at positions 8–20)
--   or 'launches' (Show HN / Product Hunt from the last few days).
-- outreach_contacts: one prospect website per run, moved through the stages by the admin tab
--   (found → contact → scanning → scanned → pitched → sent / skipped; dropped or failed on the way).
-- outreach_suppressions: never email these again (unsubscribed, bounced or added by hand). An email address or a domain.
-- Searches the agent spends are counted in serp_usage under the provider name 'outreach' (OUTREACH_SERP_LIMIT a month).
create table if not exists public.outreach_runs (
  id          uuid primary key default gen_random_uuid(),
  source      text not null check (source in ('local', 'launches')),
  niche       text,
  city        text,
  country     text not null default 'in',
  days        integer,
  max         integer not null default 15,
  keywords    jsonb not null default '[]',
  status      text not null default 'running',
  created_by  uuid,
  created_at  timestamptz not null default now()
);

create table if not exists public.outreach_contacts (
  id          uuid primary key default gen_random_uuid(),
  run_id      uuid not null references public.outreach_runs (id) on delete cascade,
  domain      text not null,
  url         text not null,
  name        text,
  kind        text,                  -- agency | business | saas
  source_ref  text,                  -- the Show HN / Product Hunt post
  ranks       jsonb not null default '[]', -- [{keyword, pos, url}]
  email       text,
  stage       text not null default 'found',
  note        text,                  -- why it was dropped or failed
  scan_id     text,
  site_score  integer,
  lead_score  integer,
  subject     text,
  body        text,
  sent_to     text,
  sent_at     timestamptz,
  created_at  timestamptz not null default now(),
  unique (run_id, domain)
);
create index if not exists outreach_contacts_domain on public.outreach_contacts (domain);
create index if not exists outreach_contacts_sent on public.outreach_contacts (sent_at) where sent_at is not null;

create table if not exists public.outreach_suppressions (
  value       text primary key,      -- lower-case email address or domain
  reason      text not null default 'manual',
  created_at  timestamptz not null default now()
);

alter table public.outreach_runs enable row level security;
alter table public.outreach_contacts enable row level security;
alter table public.outreach_suppressions enable row level security;
-- No policies: only the service role reads or writes these tables.
