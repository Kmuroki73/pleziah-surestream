-- Pleziah one-dollar DM and feed access purchases.
create table if not exists public.pleziah_dm_payments (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 creator_id uuid,
 product_type text not null check (product_type in ('creator_dm','feed_pass')),
 paypal_order_id text not null unique,
 paypal_capture_id text not null,
 amount numeric(8,2) not null check (amount=1.00),
 currency text not null default 'USD' check (currency='USD'),
 recipient_email text not null,
 status text not null default 'COMPLETED',
 created_at timestamptz not null default now()
);
alter table public.pleziah_dm_payments enable row level security;
grant select on public.pleziah_dm_payments to authenticated;
drop policy if exists "Members can view own Pleziah DM payments" on public.pleziah_dm_payments;
create policy "Members can view own Pleziah DM payments" on public.pleziah_dm_payments for select to authenticated using (auth.uid()=user_id);

-- Reactions and comments for creator-library videos (separate from Shorts IDs).
create table if not exists public.pleziah_media_reactions (
 id uuid primary key default gen_random_uuid(),
 media_id uuid not null references public.pleziah_media(id) on delete cascade,
 visitor_id text not null check(length(visitor_id) between 1 and 100),
 reaction text not null check(reaction in ('like')),
 created_at timestamptz not null default now(),
 unique(media_id,visitor_id,reaction)
);
alter table public.pleziah_media_reactions enable row level security;
grant select,insert on public.pleziah_media_reactions to anon,authenticated;
drop policy if exists "Public can read Pleziah media reactions" on public.pleziah_media_reactions;
create policy "Public can read Pleziah media reactions" on public.pleziah_media_reactions for select using(true);
drop policy if exists "Visitors can like Pleziah media" on public.pleziah_media_reactions;
create policy "Visitors can like Pleziah media" on public.pleziah_media_reactions for insert to anon,authenticated with check(visitor_id<>'' and length(visitor_id)<=100);

create table if not exists public.pleziah_media_comments (
 id uuid primary key default gen_random_uuid(),
 media_id uuid not null references public.pleziah_media(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 display_name text not null default 'Member',
 body text not null check(char_length(body) between 1 and 500),
 created_at timestamptz not null default now()
);
alter table public.pleziah_media_comments enable row level security;
grant select on public.pleziah_media_comments to anon,authenticated;
grant insert on public.pleziah_media_comments to authenticated;
drop policy if exists "Public can read creator video comments" on public.pleziah_media_comments;
create policy "Public can read creator video comments" on public.pleziah_media_comments for select using(true);
drop policy if exists "Members can comment on creator videos" on public.pleziah_media_comments;
create policy "Members can comment on creator videos" on public.pleziah_media_comments for insert to authenticated with check(auth.uid()=user_id);
