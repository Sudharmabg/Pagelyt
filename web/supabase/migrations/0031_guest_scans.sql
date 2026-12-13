-- Guest scans. Run once in the Supabase SQL editor, after 0001 to 0030.
-- A visitor who is not signed in can scan a website from the home page. The report shows only a glimpse (scores,
-- issue counts, three issue titles) until that same browser signs in and claims it. The browser keeps a private key;
-- the row keeps only its SHA-256 (guest_key). Once claimed, user_id is set and the row behaves like any other report.
-- Unclaimed guest scans are deleted after 30 days (app/api/internal/due). Server only: written with the service-role key.
alter table public.scans add column if not exists guest_key text; -- hex SHA-256 of the browser's key; null for normal scans
create index if not exists scans_guest_open on public.scans (created_at) where guest_key is not null and user_id is null;
