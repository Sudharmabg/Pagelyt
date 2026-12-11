-- Atomic rate limiter. Run once in the Supabase SQL editor (the code works before it, with the old function).
--
-- The old rate_limit_hit counted and then inserted, so a burst of parallel requests could all see "under the limit"
-- and all get through. It also deleted every day-old row in the table on every call, which got slow under a flood.
-- Now a per-key transaction lock makes count-then-insert one step, each call only trims its own key's old rows
-- (cheap, on the (key, at) index), and the table-wide sweep runs on about 1 call in 100, a batch at a time.
create or replace function public.rate_limit_hit(p_key text, p_limit int, p_window_seconds int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare n int;
begin
  perform pg_advisory_xact_lock(hashtextextended('rate_limit:' || p_key, 0));
  delete from public.rate_limits where key = p_key and at <= now() - make_interval(secs => p_window_seconds);
  select count(*) into n from public.rate_limits where key = p_key;
  if n >= p_limit then return false; end if;
  insert into public.rate_limits (key) values (p_key);
  if random() < 0.01 then
    delete from public.rate_limits
      where ctid in (select ctid from public.rate_limits where at < now() - interval '1 day' limit 5000);
  end if;
  return true;
end $$;
revoke all on function public.rate_limit_hit(text, int, int) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, int, int) to service_role;

-- Speeds up the occasional sweep of old rows.
create index if not exists rate_limits_at on public.rate_limits (at);
