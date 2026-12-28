-- Reactions for R2 and other bundled Pleziah videos.
-- Reactions are tied to authenticated members; public visitors can read counts.
create table if not exists public.pleziah_bundled_video_reactions (
  video_key text not null check (char_length(video_key) between 1 and 200),
  user_id uuid not null references auth.users(id) on delete cascade,
  reaction text not null check (reaction in ('like','repost')),
  created_at timestamptz not null default now(),
  primary key (video_key, user_id, reaction)
);

create index if not exists pleziah_bundled_video_reactions_video_idx
  on public.pleziah_bundled_video_reactions (video_key, reaction);

alter table public.pleziah_bundled_video_reactions enable row level security;
revoke all on table public.pleziah_bundled_video_reactions from anon, authenticated;
grant select on table public.pleziah_bundled_video_reactions to anon, authenticated;
grant insert, delete on table public.pleziah_bundled_video_reactions to authenticated;

drop policy if exists "Anyone can read bundled video reactions" on public.pleziah_bundled_video_reactions;
create policy "Anyone can read bundled video reactions"
  on public.pleziah_bundled_video_reactions
  for select to anon, authenticated
  using (true);

drop policy if exists "Members can react to bundled videos" on public.pleziah_bundled_video_reactions;
create policy "Members can react to bundled videos"
  on public.pleziah_bundled_video_reactions
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Members can remove their own bundled video reactions" on public.pleziah_bundled_video_reactions;
create policy "Members can remove their own bundled video reactions"
  on public.pleziah_bundled_video_reactions
  for delete to authenticated
  using (user_id = (select auth.uid()));
