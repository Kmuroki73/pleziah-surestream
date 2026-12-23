-- Public pseudonymous likes for video clips keyed by stable source ID or file name.
create table if not exists public.pleziah_model_video_reactions(
 id uuid primary key default gen_random_uuid(),
 video_key text not null check(char_length(video_key) between 1 and 200),
 visitor_id text not null check(char_length(visitor_id) between 1 and 100),
 reaction text not null default 'like' check(reaction='like'),
 created_at timestamptz not null default now(),
 unique(video_key,visitor_id,reaction)
);
create index if not exists pleziah_model_video_reactions_count_idx on public.pleziah_model_video_reactions(video_key,reaction);
alter table public.pleziah_model_video_reactions enable row level security;
grant select,insert on public.pleziah_model_video_reactions to anon,authenticated;
drop policy if exists "Public can view video reactions" on public.pleziah_model_video_reactions;
create policy "Public can view video reactions" on public.pleziah_model_video_reactions for select to anon,authenticated using(true);
drop policy if exists "Visitors can like model videos" on public.pleziah_model_video_reactions;
create policy "Visitors can like model videos" on public.pleziah_model_video_reactions for insert to anon,authenticated with check(char_length(video_key) between 1 and 200 and char_length(visitor_id) between 1 and 100 and reaction='like');
