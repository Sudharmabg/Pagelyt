-- Personal API keys for the Pagelyt MCP server (/api/mcp). Run once in the Supabase SQL editor, after 0001 to 0020.
-- A key is shown to its owner once, when it is made; only its SHA-256 hash is kept, so a database leak gives no
-- working keys. `prefix` is the first few characters, so the account page can tell keys apart.
-- RLS is on with no policies: only the server (service-role key) reads or writes this table.
create table if not exists public.api_keys (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 60),
  prefix       text not null check (char_length(prefix) between 4 and 20),
  hash         text not null unique check (char_length(hash) = 64),
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at   timestamptz
);
create index if not exists api_keys_user on public.api_keys (user_id, created_at desc);
alter table public.api_keys enable row level security;
