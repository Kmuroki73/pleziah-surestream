-- Shared Pleziah Video Studio metadata for cross-posted YourWorld match clips.
alter table public.pleziah_shorts
  add column if not exists match_id text;
alter table public.pleziah_shorts
  add column if not exists team_tags text[] not null default '{}';
