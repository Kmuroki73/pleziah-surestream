-- Encrypted YouTube OAuth token storage for Cloudflare Pages Functions.
create table if not exists public.pleziah_youtube_connections (
  channel_id text primary key,
  channel_title text not null,
  refresh_token_encrypted text not null,
  updated_at timestamptz not null default now()
);
alter table public.pleziah_youtube_connections enable row level security;
revoke all on public.pleziah_youtube_connections from anon, authenticated;
grant all on public.pleziah_youtube_connections to service_role;
