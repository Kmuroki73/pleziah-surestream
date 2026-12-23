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
