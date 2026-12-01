-- Fix-impact history. Run once in the Supabase SQL editor before deploying the code that goes with it.
--
-- When the owner marks an issue as fixed, Pagelyt records when, for which site, and the pages the issue was on, so
-- the Google data view can compare those pages' clicks, visits and key events before and after the fix. Reopening
-- the issue deletes its row. One row per site and finding (marking it fixed again moves the date). RLS is on with no
-- policies: only the server's service-role key reads or writes it.
create table if not exists public.fix_events (
  site_id     uuid not null references public.sites(id) on delete cascade,
  finding_key text not null,
  finding_id  text not null,
  module      text not null,
  title       text not null,
  pages       text[] not null default '{}',
  scan_id     text,
  fixed_at    timestamptz not null default now(),
  primary key (site_id, finding_key)
);
create index if not exists fix_events_site_time on public.fix_events (site_id, fixed_at desc);
alter table public.fix_events enable row level security;

-- The before/after numbers are cached like the other Google data, as source 'impact'.
alter table public.google_cache drop constraint if exists google_cache_source_check;
alter table public.google_cache add constraint google_cache_source_check check (source in (
  'gsc', 'gsc_7', 'gsc_90', 'gsc_ai',
  'ga4', 'ga4_7', 'ga4_90', 'ga4_ai',
  'ads', 'ads_7', 'ads_90', 'ads_ai',
  'all_ai', 'gtm', 'crux', 'impact'
));
