-- Scan step lock and try count. Run once in the Supabase SQL editor (the code works without it, with no lock or skip).
--
-- Cloudflare can stop a scan step part way (Workers CPU limit, error 1102). Nothing of that try is saved, so the next
-- call runs the same stage again. These columns let the server count the tries at the current stage (after 3 it
-- skips the stage and the report still finishes) and stop two viewers running one stage at once.
alter table public.scans
  add column if not exists step_try integer not null default 0,
  add column if not exists step_at  timestamptz,
  add column if not exists step_by  text;
