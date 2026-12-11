-- Pleziah V5: sports worlds, Shorts, realtime rooms, community predictions and VIP.
-- Additive migration; does not touch ForeignLovee or unrelated projects.
create extension if not exists pgcrypto;

create table if not exists public.pleziah_shorts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null default 'Fan',
  video_url text not null,
  caption text not null default '',
  event_slug text,
  created_at timestamptz not null default now()
);
create index if not exists pleziah_shorts_created_idx on public.pleziah_shorts(created_at desc);

create table if not exists public.pleziah_short_comments (
  id uuid primary key default gen_random_uuid(),
  short_id uuid not null references public.pleziah_shorts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null default 'Fan',
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists pleziah_short_comments_idx on public.pleziah_short_comments(short_id,created_at desc);

create table if not exists public.pleziah_room_messages (
  id uuid primary key default gen_random_uuid(),
  room_slug text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null default 'Fan',
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists pleziah_room_messages_idx on public.pleziah_room_messages(room_slug,created_at);

create table if not exists public.pleziah_predictions (
  id uuid primary key default gen_random_uuid(),
  event_id text not null,
  home_name text not null,
  away_name text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  choice text not null check (choice in ('home','away')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(event_id,user_id)
);
create index if not exists pleziah_predictions_event_idx on public.pleziah_predictions(event_id);

-- Return only aggregate poll totals and the current viewer's own choice.
-- Raw voter IDs are never exposed to browsers.
create or replace function public.pleziah_event_vote_summary(p_event_id text)
returns table(home_votes bigint, away_votes bigint, my_vote text)
language sql stable security definer set search_path=public
as $
  select
    count(*) filter (where choice='home'),
    count(*) filter (where choice='away'),
    (select p.choice from public.pleziah_predictions p where p.event_id=p_event_id and p.user_id=auth.uid() limit 1)
  from public.pleziah_predictions
  where event_id=p_event_id;
$;
revoke all on function public.pleziah_event_vote_summary(text) from public;
grant execute on function public.pleziah_event_vote_summary(text) to anon, authenticated;


create table if not exists public.pleziah_memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text not null default 'inactive' check (status in ('active','inactive','cancelled')),
  paypal_order_id text unique,
  amount numeric(8,2) not null default 2.99,
  currency text not null default 'USD',
  updated_at timestamptz not null default now()
);
create table if not exists public.pleziah_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  paypal_order_id text not null unique,
  paypal_capture_id text not null,
  amount numeric(8,2) not null,
  currency text not null,
  recipient_email text not null,
  status text not null,
  created_at timestamptz not null default now()
);

alter table public.pleziah_shorts enable row level security;
alter table public.pleziah_short_comments enable row level security;
alter table public.pleziah_room_messages enable row level security;
alter table public.pleziah_predictions enable row level security;
alter table public.pleziah_memberships enable row level security;
alter table public.pleziah_payments enable row level security;

drop policy if exists "Public can view Pleziah shorts" on public.pleziah_shorts;
create policy "Public can view Pleziah shorts" on public.pleziah_shorts for select using (true);
drop policy if exists "Members can upload own Pleziah shorts" on public.pleziah_shorts;
create policy "Members can upload own Pleziah shorts" on public.pleziah_shorts for insert to authenticated with check (auth.uid()=user_id);
drop policy if exists "Owners can delete own Pleziah shorts" on public.pleziah_shorts;
create policy "Owners can delete own Pleziah shorts" on public.pleziah_shorts for delete to authenticated using (auth.uid()=user_id);

drop policy if exists "Public can read Pleziah short comments" on public.pleziah_short_comments;
create policy "Public can read Pleziah short comments" on public.pleziah_short_comments for select using (true);
drop policy if exists "Members can comment on Pleziah shorts" on public.pleziah_short_comments;
create policy "Members can comment on Pleziah shorts" on public.pleziah_short_comments for insert to authenticated with check (auth.uid()=user_id);

drop policy if exists "Public can read Pleziah room messages" on public.pleziah_room_messages;
create policy "Public can read Pleziah room messages" on public.pleziah_room_messages for select using (true);
drop policy if exists "Members can send Pleziah room messages" on public.pleziah_room_messages;
create policy "Members can send Pleziah room messages" on public.pleziah_room_messages for insert to authenticated with check (auth.uid()=user_id);

drop policy if exists "Public can read Pleziah predictions" on public.pleziah_predictions;
drop policy if exists "Members can vote once per event" on public.pleziah_predictions;
create policy "Members can vote once per event" on public.pleziah_predictions for insert to authenticated with check (auth.uid()=user_id);
drop policy if exists "Members can update own event vote" on public.pleziah_predictions;
create policy "Members can update own event vote" on public.pleziah_predictions for update to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);

drop policy if exists "Members can read own VIP membership" on public.pleziah_memberships;
create policy "Members can read own VIP membership" on public.pleziah_memberships for select to authenticated using (auth.uid()=user_id);
drop policy if exists "Members can read own Pleziah payments" on public.pleziah_payments;
create policy "Members can read own Pleziah payments" on public.pleziah_payments for select to authenticated using (auth.uid()=user_id);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('pleziah-shorts','pleziah-shorts',true,104857600,array['video/mp4','video/webm','video/quicktime','video/x-m4v'])
on conflict(id) do update set public=true,file_size_limit=104857600,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Public can view Pleziah short files" on storage.objects;
create policy "Public can view Pleziah short files" on storage.objects for select using (bucket_id='pleziah-shorts');
drop policy if exists "Members can upload Pleziah short files" on storage.objects;
create policy "Members can upload Pleziah short files" on storage.objects for insert to authenticated with check (bucket_id='pleziah-shorts' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Members can delete own Pleziah short files" on storage.objects;
create policy "Members can delete own Pleziah short files" on storage.objects for delete to authenticated using (bucket_id='pleziah-shorts' and (storage.foldername(name))[1]=auth.uid()::text);

do $$
begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='pleziah_room_messages') then
    alter publication supabase_realtime add table public.pleziah_room_messages;
  end if;
end $$;
