-- Pleziah adult-first / sports-separated content lanes.
alter table public.pleziah_shorts
  add column if not exists world text not null default 'sports';
alter table public.pleziah_shorts
  drop constraint if exists pleziah_shorts_world_check;
alter table public.pleziah_shorts
  add constraint pleziah_shorts_world_check check (world in ('adult','sports'));

-- Public, pseudonymous reactions so visitors can like/upvote without accounts.
create table if not exists public.pleziah_short_reactions (
  id uuid primary key default gen_random_uuid(),
  short_id uuid not null references public.pleziah_shorts(id) on delete cascade,
  visitor_id text not null,
  reaction text not null check (reaction in ('like','upvote')),
  created_at timestamptz not null default now(),
  unique(short_id,visitor_id,reaction)
);
alter table public.pleziah_short_reactions enable row level security;
grant select,insert on public.pleziah_short_reactions to anon,authenticated;
drop policy if exists "Public can read Pleziah reactions" on public.pleziah_short_reactions;
create policy "Public can read Pleziah reactions" on public.pleziah_short_reactions for select using (true);
drop policy if exists "Visitors can react to Pleziah shorts" on public.pleziah_short_reactions;
create policy "Visitors can react to Pleziah shorts" on public.pleziah_short_reactions for insert to anon,authenticated with check (visitor_id <> '' and length(visitor_id) <= 100);

-- Scheduled creator lives are visible publicly only after creator/admin publishing.
create table if not exists public.pleziah_live_sessions (
  id uuid primary key default gen_random_uuid(),
  world text not null default 'adult' check (world in ('adult','sports')),
  title text not null,
  category text not null default 'creator-session',
  host_name text not null,
  creator_id uuid references public.pleziah_creators(id) on delete set null,
  starts_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('draft','scheduled','live','ended')),
  is_published boolean not null default false,
  preview_url text,
  created_at timestamptz not null default now()
);
alter table public.pleziah_live_sessions enable row level security;
grant select on public.pleziah_live_sessions to anon,authenticated;
drop policy if exists "Public can view published Pleziah lives" on public.pleziah_live_sessions;
create policy "Public can view published Pleziah lives" on public.pleziah_live_sessions for select using (is_published=true and status in ('scheduled','live'));

-- Anonymous visitor reactions power likes and upvotes without forcing registration.
create table if not exists public.pleziah_short_reactions (
  id uuid primary key default gen_random_uuid(),
  short_id uuid not null references public.pleziah_shorts(id) on delete cascade,
  visitor_id text not null check (length(visitor_id) between 1 and 100),
  reaction text not null check (reaction in ('like','upvote')),
  created_at timestamptz not null default now(),
  unique(short_id,visitor_id,reaction)
);
alter table public.pleziah_short_reactions enable row level security;
grant select,insert on public.pleziah_short_reactions to anon,authenticated;
drop policy if exists "Public can read Pleziah reactions" on public.pleziah_short_reactions;
create policy "Public can read Pleziah reactions" on public.pleziah_short_reactions for select using (true);
drop policy if exists "Visitors can react to Pleziah shorts" on public.pleziah_short_reactions;
create policy "Visitors can react to Pleziah shorts" on public.pleziah_short_reactions for insert to anon,authenticated
  with check (visitor_id <> '' and length(visitor_id) <= 100);

-- Scheduled live sessions are visible only after they are published.
create table if not exists public.pleziah_live_sessions (
  id uuid primary key default gen_random_uuid(),
  world text not null default 'adult' check (world in ('adult','sports')),
  title text not null,
  category text not null default 'creator-session',
  host_name text not null,
  creator_id uuid references public.pleziah_creators(id) on delete set null,
  starts_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('draft','scheduled','live','ended')),
  is_published boolean not null default false,
  preview_url text,
  created_at timestamptz not null default now()
);
alter table public.pleziah_live_sessions enable row level security;
grant select on public.pleziah_live_sessions to anon,authenticated;
drop policy if exists "Public can view published Pleziah lives" on public.pleziah_live_sessions;
create policy "Public can view published Pleziah lives" on public.pleziah_live_sessions for select
  using (is_published=true and status in ('scheduled','live'));

-- Trending feed ranks published Shorts by community upvotes, then recency.
create or replace view public.pleziah_short_trending
with (security_invoker = true)
as
select s.*,
  count(r.id) filter (where r.reaction='upvote')::bigint as upvotes,
  count(r.id) filter (where r.reaction='like')::bigint as likes
from public.pleziah_shorts s
left join public.pleziah_short_reactions r on r.short_id=s.id
group by s.id;
grant select on public.pleziah_short_trending to anon,authenticated;
