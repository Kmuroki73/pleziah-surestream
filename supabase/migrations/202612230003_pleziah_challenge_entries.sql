-- Moderated video entries for community challenges.
create table if not exists public.pleziah_challenge_entries(
 id uuid primary key default gen_random_uuid(),
 challenge_id uuid not null references public.pleziah_challenges(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 video_url text not null,
 caption text not null default '' check(char_length(caption)<=500),
 status text not null default 'pending_review' check(status in('pending_review','published','rejected')),
 created_at timestamptz not null default now()
);
create index if not exists pleziah_challenge_entries_public_idx on public.pleziah_challenge_entries(challenge_id,status,created_at desc);
alter table public.pleziah_challenge_entries enable row level security;
grant select on public.pleziah_challenge_entries to anon,authenticated;\ngrant insert on public.pleziah_challenge_entries to authenticated;
drop policy if exists "Public can view approved challenge entries" on public.pleziah_challenge_entries;
create policy "Public can view approved challenge entries" on public.pleziah_challenge_entries for select to anon,authenticated using(status='published');
drop policy if exists "Authors can view own challenge entries" on public.pleziah_challenge_entries;
create policy "Authors can view own challenge entries" on public.pleziah_challenge_entries for select to authenticated using(auth.uid()=user_id);
drop policy if exists "Members submit challenge videos for review" on public.pleziah_challenge_entries;
create policy "Members submit challenge videos for review" on public.pleziah_challenge_entries for insert to authenticated with check(auth.uid()=user_id and status='pending_review' and exists(select 1 from public.pleziah_challenges c where c.id=challenge_id and c.status='published'));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('pleziah-challenge-entries','pleziah-challenge-entries',false,104857600,array['video/mp4','video/webm','video/quicktime']) on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Challenge owners and approved entries can read videos" on storage.objects;
create policy "Challenge owners and approved entries can read videos" on storage.objects for select to anon,authenticated using(bucket_id='pleziah-challenge-entries' and ((storage.foldername(name))[1]=(select auth.uid())::text or exists(select 1 from public.pleziah_challenge_entries e where e.video_url=name and e.status='published')));
drop policy if exists "Members upload own challenge videos" on storage.objects;
create policy "Members upload own challenge videos" on storage.objects for insert to authenticated with check(bucket_id='pleziah-challenge-entries' and (storage.foldername(name))[1]=(select auth.uid())::text);
