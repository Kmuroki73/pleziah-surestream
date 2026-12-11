-- Pleziah Sports launch: social shorts, comments, live rooms and VIP payments.
create extension if not exists pgcrypto;

create table if not exists public.pleziah_live_rooms (
  slug text primary key,
  title text not null,
  sport text not null,
  starts_at timestamptz,
  watch_url text,
  created_at timestamptz not null default now()
);
insert into public.pleziah_live_rooms(slug,title,sport,starts_at,watch_url) values
('fury-vs-joshua','Fury vs Joshua','Boxing','2026-12-12T01:30:00Z','https://www.netflix.com/tudum/features/tyson-fury-anthony-joshua-live-on-netflix'),
('man-city-vs-chelsea','Man City vs Chelsea','Football','2026-12-12T17:30:00Z','https://www.premierleague.com/en/broadcast-schedules'),
('fulham-vs-brentford','Fulham vs Brentford','Football','2026-12-12T15:00:00Z','https://www.premierleague.com/en/broadcast-schedules'),
('ipswich-vs-newcastle','Ipswich vs Newcastle','Football','2026-12-12T15:00:00Z','https://www.premierleague.com/en/broadcast-schedules'),
('liverpool-vs-leeds','Liverpool vs Leeds','Football','2026-12-12T15:00:00Z','https://www.premierleague.com/en/broadcast-schedules'),
('arsenal-vs-bournemouth','Arsenal vs Bournemouth','Football','2026-12-13T14:00:00Z','https://www.premierleague.com/en/broadcast-schedules'),
('brighton-vs-everton','Brighton vs Everton','Football','2026-12-13T14:00:00Z','https://www.premierleague.com/en/broadcast-schedules'),
('sunderland-vs-forest','Sunderland vs Nottingham Forest','Football','2026-12-13T14:00:00Z','https://www.premierleague.com/en/broadcast-schedules'),
('coventry-vs-villa','Coventry vs Aston Villa','Football','2026-12-13T16:30:00Z','https://www.premierleague.com/en/broadcast-schedules'),
('palace-vs-man-utd','Crystal Palace vs Man United','Football','2026-12-13T19:00:00Z','https://www.premierleague.com/en/broadcast-schedules')
on conflict (slug) do nothing;

create table if not exists public.pleziah_room_messages (
  id uuid primary key default gen_random_uuid(),
  room_slug text not null references public.pleziah_live_rooms(slug) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null default 'Fan',
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists pleziah_room_messages_room_created_idx on public.pleziah_room_messages(room_slug,created_at);

create table if not exists public.pleziah_shorts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null default 'Fan',
  video_url text not null,
  caption text not null default '',
  event_slug text references public.pleziah_live_rooms(slug) on delete set null,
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

create table if not exists public.pleziah_memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text not null default 'inactive' check (status in ('inactive','active','refunded','suspended')),
  paypal_order_id text unique,
  amount numeric(8,2) not null default 2.99,
  currency text not null default 'USD',
  updated_at timestamptz not null default now()
);
create table if not exists public.pleziah_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  paypal_order_id text not null unique,
  paypal_capture_id text,
  amount numeric(8,2) not null,
  currency text not null,
  recipient_email text not null,
  status text not null,
  created_at timestamptz not null default now()
);

alter table public.pleziah_live_rooms enable row level security;
alter table public.pleziah_room_messages enable row level security;
alter table public.pleziah_shorts enable row level security;
alter table public.pleziah_short_comments enable row level security;
alter table public.pleziah_memberships enable row level security;
alter table public.pleziah_payments enable row level security;

drop policy if exists "Anyone can read Pleziah rooms" on public.pleziah_live_rooms;
create policy "Anyone can read Pleziah rooms" on public.pleziah_live_rooms for select using (true);
drop policy if exists "Anyone can read Pleziah room messages" on public.pleziah_room_messages;
create policy "Anyone can read Pleziah room messages" on public.pleziah_room_messages for select using (true);
drop policy if exists "Signed-in fans can post room messages" on public.pleziah_room_messages;
create policy "Signed-in fans can post room messages" on public.pleziah_room_messages for insert to authenticated with check (auth.uid()=user_id);
drop policy if exists "Anyone can read Pleziah shorts" on public.pleziah_shorts;
create policy "Anyone can read Pleziah shorts" on public.pleziah_shorts for select using (true);
drop policy if exists "Signed-in fans can post Pleziah shorts" on public.pleziah_shorts;
create policy "Signed-in fans can post Pleziah shorts" on public.pleziah_shorts for insert to authenticated with check (auth.uid()=user_id);
drop policy if exists "Anyone can read Pleziah short comments" on public.pleziah_short_comments;
create policy "Anyone can read Pleziah short comments" on public.pleziah_short_comments for select using (true);
drop policy if exists "Signed-in fans can comment on Pleziah shorts" on public.pleziah_short_comments;
create policy "Signed-in fans can comment on Pleziah shorts" on public.pleziah_short_comments for insert to authenticated with check (auth.uid()=user_id);
drop policy if exists "Users can read own Pleziah membership" on public.pleziah_memberships;
create policy "Users can read own Pleziah membership" on public.pleziah_memberships for select to authenticated using (auth.uid()=user_id);
drop policy if exists "Users can read own Pleziah payments" on public.pleziah_payments;
create policy "Users can read own Pleziah payments" on public.pleziah_payments for select to authenticated using (auth.uid()=user_id);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('pleziah-shorts','pleziah-shorts',true,104857600,array['video/mp4','video/webm','video/quicktime'])
on conflict(id) do update set public=true,file_size_limit=104857600,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Public can view Pleziah shorts storage" on storage.objects;
create policy "Public can view Pleziah shorts storage" on storage.objects for select using (bucket_id='pleziah-shorts');
drop policy if exists "Fans can upload Pleziah shorts storage" on storage.objects;
create policy "Fans can upload Pleziah shorts storage" on storage.objects for insert to authenticated with check (bucket_id='pleziah-shorts' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Fans can delete own Pleziah shorts storage" on storage.objects;
create policy "Fans can delete own Pleziah shorts storage" on storage.objects for delete to authenticated using (bucket_id='pleziah-shorts' and (storage.foldername(name))[1]=auth.uid()::text);

do $$
begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='pleziah_room_messages') then
    alter publication supabase_realtime add table public.pleziah_room_messages;
  end if;
end $$;
