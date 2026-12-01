-- Real-user speed (Chrome UX Report): one cached row per site, source 'crux' (no date window).
alter table public.google_cache drop constraint if exists google_cache_source_check;
alter table public.google_cache add constraint google_cache_source_check check (source in (
  'gsc', 'gsc_7', 'gsc_90', 'gsc_ai',
  'ga4', 'ga4_7', 'ga4_90', 'ga4_ai',
  'ads', 'ads_7', 'ads_90', 'ads_ai',
  'all_ai', 'gtm', 'crux'
));
