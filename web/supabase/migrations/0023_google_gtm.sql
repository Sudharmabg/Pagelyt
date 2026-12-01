-- Google Tag Manager (read-only): the container linked to a site, and its cached live version.
alter table public.google_links
  add column if not exists gtm_container text,
  add column if not exists gtm_public_id text,
  add column if not exists gtm_name text;

alter table public.google_cache drop constraint if exists google_cache_source_check;
alter table public.google_cache add constraint google_cache_source_check check (source in (
  'gsc', 'gsc_7', 'gsc_90', 'gsc_ai',
  'ga4', 'ga4_7', 'ga4_90', 'ga4_ai',
  'ads', 'ads_7', 'ads_90', 'ads_ai',
  'all_ai', 'gtm'
));
