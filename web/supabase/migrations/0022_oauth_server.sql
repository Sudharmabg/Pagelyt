-- OAuth 2.1 for the Pagelyt MCP server, so Claude.ai, ChatGPT and other connectors can link a Pagelyt account with
-- one click (/oauth/authorize). Run once in the Supabase SQL editor, after 0001 to 0021.
-- Clients register themselves (RFC 7591 dynamic registration) and are public clients: PKCE (S256), no secret.
-- A grant is one person's approval of one client; disconnecting it on the account page revokes every token under it.
-- Codes and tokens are stored as SHA-256 hashes only. All tables have RLS on with no policies (server only).
create table if not exists public.oauth_clients (
  id            text primary key check (char_length(id) between 8 and 64),
  name          text not null check (char_length(name) between 1 and 100),
  redirect_uris text[] not null check (cardinality(redirect_uris) between 1 and 10),
  client_uri    text check (char_length(client_uri) <= 300),
  created_at    timestamptz not null default now()
);
alter table public.oauth_clients enable row level security;

create table if not exists public.oauth_grants (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  client_id    text not null references public.oauth_clients(id) on delete cascade,
  redirect_uri text not null,                           -- where the approval sent the person back to (shown on the account page)
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at   timestamptz
);
create index if not exists oauth_grants_user on public.oauth_grants (user_id, created_at desc);
alter table public.oauth_grants enable row level security;

create table if not exists public.oauth_tokens (
  hash         text primary key check (char_length(hash) = 64),
  kind         text not null check (kind in ('code', 'access', 'refresh')),
  grant_id     uuid not null references public.oauth_grants(id) on delete cascade,
  user_id      uuid not null references auth.users(id) on delete cascade,
  client_id    text not null,
  redirect_uri text,                                    -- codes only: must match at the token endpoint
  challenge    text,                                    -- codes only: PKCE S256 code_challenge
  resource     text,                                    -- the MCP server URL the token is for (RFC 8707)
  expires_at   timestamptz not null,
  used_at      timestamptz,                             -- codes and refresh tokens work once
  created_at   timestamptz not null default now()
);
create index if not exists oauth_tokens_grant on public.oauth_tokens (grant_id);
create index if not exists oauth_tokens_expiry on public.oauth_tokens (expires_at);
alter table public.oauth_tokens enable row level security;
