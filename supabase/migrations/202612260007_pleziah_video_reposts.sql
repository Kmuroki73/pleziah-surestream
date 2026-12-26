-- Add real reposts beside likes for full-width Pleziah Shorts.
alter table public.pleziah_model_video_reactions
  drop constraint if exists pleziah_model_video_reactions_reaction_check;

alter table public.pleziah_model_video_reactions
  add constraint pleziah_model_video_reactions_reaction_check
  check (reaction in ('like','repost'));

drop policy if exists "Visitors can like model videos" on public.pleziah_model_video_reactions;
drop policy if exists "Visitors can react to model videos" on public.pleziah_model_video_reactions;

create policy "Visitors can react to model videos"
  on public.pleziah_model_video_reactions
  for insert to anon, authenticated
  with check (
    char_length(video_key) between 1 and 200
    and char_length(visitor_id) between 1 and 100
    and reaction in ('like','repost')
  );

create index if not exists pleziah_model_video_reposts_count_idx
  on public.pleziah_model_video_reactions(video_key)
  where reaction='repost';

comment on table public.pleziah_model_video_reactions is
  'Pseudonymous likes and reposts for Pleziah video feed cards.';
