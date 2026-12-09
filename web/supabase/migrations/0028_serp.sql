-- Live Google results (rank checker). Run once in the Supabase SQL editor.
--
-- serp_cache: one page of search results (10 results) per search, country and page number, shared by every user.
--   Read back for 7 days; older rows stay so they can still be shown, with their date, once the month's free
--   searches are used up.
-- serp_usage: how many searches each provider has answered this month (its free allowance), and whether the admin
--   has been told it passed 80%.
create table if not exists public.serp_cache (
  key        text primary key,
  data       jsonb not null,
  fetched_at timestamptz not null default now()
);

create table if not exists public.serp_usage (
  provider text not null,
  month    text not null,            -- 'YYYY-MM' (UTC)
  used     integer not null default 0,
  alerted  boolean not null default false,
  primary key (provider, month)
);

alter table public.serp_cache enable row level security;
alter table public.serp_usage enable row level security;
-- No policies: only the service role reads or writes these tables.

-- Counts one search for a provider, unless its allowance for the month is used up.
-- Returns the new count, or null when the allowance is used up (nothing is counted then).
create or replace function public.serp_use(p_provider text, p_month text, p_limit int)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare n integer;
begin
  insert into public.serp_usage (provider, month) values (p_provider, p_month) on conflict do nothing;
  update public.serp_usage set used = used + 1
    where provider = p_provider and month = p_month and used < p_limit
    returning used into n;
  return n;
end $$;
revoke all on function public.serp_use(text, text, int) from public, anon, authenticated;

-- Marks the 80% email as sent for a provider and month. True only for the call that flipped it, so it goes once.
create or replace function public.serp_alert_once(p_provider text, p_month text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare n integer;
begin
  update public.serp_usage set alerted = true
    where provider = p_provider and month = p_month and not alerted;
  get diagnostics n = row_count;
  return n > 0;
end $$;
revoke all on function public.serp_alert_once(text, text) from public, anon, authenticated;
