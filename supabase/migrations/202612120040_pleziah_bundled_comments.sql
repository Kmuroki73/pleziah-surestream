-- Public, free comments for the 30 bundled Pleziah clips.
create table if not exists public.pleziah_bundled_video_comments (
  id uuid primary key default gen_random_uuid(),
  video_key text not null check (char_length(video_key) between 1 and 120),
  visitor_id text not null check (char_length(visitor_id) between 1 and 100),
  display_name text not null default 'Guest' check (char_length(display_name) between 1 and 40),
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists pleziah_bundled_video_comments_idx
  on public.pleziah_bundled_video_comments(video_key, created_at desc);
alter table public.pleziah_bundled_video_comments enable row level security;
grant select, insert on public.pleziah_bundled_video_comments to anon, authenticated;
drop policy if exists "Anyone can read bundled video comments" on public.pleziah_bundled_video_comments;
create policy "Anyone can read bundled video comments"
  on public.pleziah_bundled_video_comments for select to anon, authenticated using (true);
drop policy if exists "Visitors can post bundled video comments" on public.pleziah_bundled_video_comments;
create policy "Visitors can post bundled video comments"
  on public.pleziah_bundled_video_comments for insert to anon, authenticated
  with check (
    char_length(video_key) between 1 and 120
    and char_length(visitor_id) between 1 and 100
    and char_length(display_name) between 1 and 40
    and char_length(body) between 1 and 500
  );

create or replace function public.limit_pleziah_bundled_comment_rate()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (
    select count(*) from public.pleziah_bundled_video_comments
    where visitor_id = new.visitor_id
      and created_at > now() - interval '60 seconds'
  ) >= 5 then
    raise exception 'Please wait before posting another comment.';
  end if;
  return new;
end;
$$;
drop trigger if exists pleziah_bundled_comment_rate on public.pleziah_bundled_video_comments;
create trigger pleziah_bundled_comment_rate
  before insert on public.pleziah_bundled_video_comments
  for each row execute function public.limit_pleziah_bundled_comment_rate();
