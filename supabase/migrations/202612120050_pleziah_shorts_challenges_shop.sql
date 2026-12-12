-- Pleziah discovery, Shorts creator queue, challenges and affiliate catalogue.
-- Existing Live pages and their data are not modified by this migration.

alter table public.pleziah_shorts
  add column if not exists publication_status text not null default 'published'
    check (publication_status in ('pending_review','published','rejected')),
  add column if not exists hashtags text[] not null default '{}',
  add column if not exists source_rights_confirmed boolean not null default false;

drop policy if exists "Public can view Pleziah shorts" on public.pleziah_shorts;
create policy "Public can view published Pleziah shorts"
  on public.pleziah_shorts for select to anon,authenticated
  using (publication_status='published');
drop policy if exists "Owners can view own Pleziah shorts" on public.pleziah_shorts;
create policy "Owners can view own Pleziah shorts"
  on public.pleziah_shorts for select to authenticated
  using (auth.uid()=user_id);
drop policy if exists "Members can upload own Pleziah shorts" on public.pleziah_shorts;
create policy "Members can submit own Pleziah shorts"
  on public.pleziah_shorts for insert to authenticated
  with check (auth.uid()=user_id and publication_status='pending_review' and source_rights_confirmed=true);
create index if not exists pleziah_shorts_publication_idx
  on public.pleziah_shorts(world,publication_status,created_at desc);

create table if not exists public.pleziah_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check(char_length(title) between 3 and 100),
  description text not null default '',
  hashtag text not null,
  status text not null default 'pending_review' check(status in ('pending_review','published','rejected','closed')),
  created_at timestamptz not null default now()
);
alter table public.pleziah_challenges enable row level security;
grant select on public.pleziah_challenges to anon,authenticated;
grant insert on public.pleziah_challenges to authenticated;
drop policy if exists "Public can view published challenges" on public.pleziah_challenges;
create policy "Public can view published challenges" on public.pleziah_challenges for select using(status='published');
drop policy if exists "Members can submit challenges" on public.pleziah_challenges;
create policy "Members can submit challenges" on public.pleziah_challenges for insert to authenticated with check(auth.uid()=user_id and status='pending_review');

create table if not exists public.pleziah_affiliate_products (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  merchant text not null,
  price numeric(12,2),
  currency text not null default 'ZAR',
  image_url text,
  video_url text,
  affiliate_url text not null,
  countries text[] not null default array['ZA'],
  rating numeric(2,1),
  review_count integer not null default 0,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.pleziah_affiliate_products enable row level security;
grant select on public.pleziah_affiliate_products to anon,authenticated;
drop policy if exists "Public can view active affiliate products" on public.pleziah_affiliate_products;
create policy "Public can view active affiliate products" on public.pleziah_affiliate_products for select using(is_active=true);

create table if not exists public.pleziah_product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.pleziah_affiliate_products(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  rating integer not null check(rating between 1 and 5),
  review text not null check(char_length(review) between 5 and 1000),
  created_at timestamptz not null default now(),
  unique(product_id,user_id)
);
alter table public.pleziah_product_reviews enable row level security;
grant select,insert on public.pleziah_product_reviews to authenticated;
grant select on public.pleziah_product_reviews to anon;
drop policy if exists "Public can read product reviews" on public.pleziah_product_reviews;
create policy "Public can read product reviews" on public.pleziah_product_reviews for select using(true);
drop policy if exists "Members can review products" on public.pleziah_product_reviews;
create policy "Members can review products" on public.pleziah_product_reviews for insert to authenticated with check(auth.uid()=user_id);
