-- Mercpoint Motors V3: dedicated schema for social showroom, sales and customer journey.
-- Apply only inside the dedicated Mercpoint Supabase project.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'Mercpoint customer',
  avatar_url text,
  role text not null default 'customer' check (role in ('customer','staff','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Keep privileged helpers outside the exposed public API schema.
create schema if not exists mercpoint_private;
revoke all on schema mercpoint_private from public;
grant usage on schema mercpoint_private to anon, authenticated, supabase_auth_admin;

create or replace function mercpoint_private.is_mercpoint_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('staff','admin')
  );
$$;
revoke all on function mercpoint_private.is_mercpoint_staff() from public, anon, authenticated, service_role;
grant execute on function mercpoint_private.is_mercpoint_staff() to anon, authenticated;

create or replace function mercpoint_private.handle_mercpoint_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles(id, full_name, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Mercpoint customer'),
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function mercpoint_private.handle_mercpoint_new_user() from public, anon, authenticated, service_role;
grant execute on function mercpoint_private.handle_mercpoint_new_user() to supabase_auth_admin;

drop trigger if exists on_mercpoint_auth_user_created on auth.users;
create trigger on_mercpoint_auth_user_created
after insert on auth.users
for each row execute function mercpoint_private.handle_mercpoint_new_user();

create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  make text not null,
  model text not null,
  year integer not null check (year between 1950 and 2100),
  mileage_km integer not null default 0 check (mileage_km >= 0),
  fuel_type text not null default 'Petrol',
  transmission text not null default 'Automatic',
  engine_cc integer not null default 0 check (engine_cc >= 0),
  body_type text,
  colour text,
  price_kes bigint,
  price_on_request boolean not null default true,
  status text not null default 'available' check (status in ('available','reserved','sold','in_transit','draft')),
  image_url text,
  media jsonb not null default '[]'::jsonb,
  description text,
  inspection_score integer,
  kra_cleared boolean not null default false,
  logbook_ready boolean not null default false,
  stock_location text not null default 'Mombasa showroom',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.saved_vehicles (
  user_id uuid not null references public.profiles(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, vehicle_id)
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  vehicle_label text,
  caption text not null default '',
  category text not null default 'Showroom update',
  media jsonb not null default '[]'::jsonb,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint posts_have_content check (length(trim(caption)) > 0 or jsonb_array_length(media) > 0)
);

create table if not exists public.post_likes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (post_id, user_id)
);

create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  vehicle_label text,
  customer_name text not null,
  phone text not null,
  purchase_method text not null default 'Cash',
  message text,
  status text not null default 'new' check (status in ('new','contacted','viewing_booked','converted','closed')),
  staff_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.import_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  make text not null,
  model text not null,
  year_from integer,
  year_to integer,
  origin_country text not null,
  max_budget_kes bigint,
  fuel_type text,
  transmission text,
  notes text,
  status text not null default 'quote_requested' check (status in ('quote_requested','reviewing','quoted','approved','sourcing','shipping','cleared','delivered','closed')),
  staff_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.trade_ins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  make text not null,
  model text not null,
  year integer not null,
  mileage_km integer not null,
  registration text,
  phone text not null,
  condition text not null default 'Good',
  notes text,
  photo_urls jsonb not null default '[]'::jsonb,
  indicative_value_kes bigint,
  status text not null default 'valuation_requested' check (status in ('valuation_requested','reviewing','inspection_booked','offer_sent','accepted','declined','closed')),
  staff_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('MP-' || upper(substr(encode(gen_random_bytes(5), 'hex'), 1, 10))),
  user_id uuid not null references public.profiles(id) on delete restrict,
  enquiry_id uuid references public.enquiries(id) on delete set null,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  vehicle_label text not null,
  total_kes bigint,
  payment_method text,
  status text not null default 'pending_agreement' check (status in ('pending_agreement','deposit_pending','deposit_received','balance_pending','paid','documents','ready_for_handover','delivered','cancelled')),
  staff_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payment_records (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete restrict,
  method text not null check (method in ('M-Pesa','Bank transfer','Cash','Hire purchase','Bank finance','SACCO finance','Trade-in')),
  amount_kes bigint not null check (amount_kes > 0),
  transaction_reference text,
  proof_url text,
  status text not null default 'submitted' check (status in ('submitted','verified','rejected','refunded')),
  submitted_at timestamptz not null default now(),
  verified_by uuid references public.profiles(id) on delete set null,
  verified_at timestamptz,
  staff_note text
);

create table if not exists public.deliveries (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete restrict,
  delivery_address text not null,
  delivery_phone text,
  scheduled_at timestamptz,
  status text not null default 'awaiting_schedule' check (status in ('awaiting_schedule','scheduled','preparing','dispatched','arrived','handed_over','rescheduled')),
  tracking_note text,
  handover_confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists vehicles_status_created_idx on public.vehicles(status, created_at desc);
create index if not exists saved_vehicles_vehicle_idx on public.saved_vehicles(vehicle_id);
create index if not exists posts_public_created_idx on public.posts(is_public, created_at desc);
create index if not exists posts_user_idx on public.posts(user_id);
create index if not exists post_likes_post_idx on public.post_likes(post_id);
create index if not exists post_comments_post_idx on public.post_comments(post_id, created_at);
create index if not exists enquiries_user_created_idx on public.enquiries(user_id, created_at desc);
create index if not exists orders_user_created_idx on public.orders(user_id, created_at desc);
create unique index if not exists orders_one_per_enquiry_idx on public.orders(enquiry_id) where enquiry_id is not null;
create index if not exists deliveries_order_idx on public.deliveries(order_id);
create index if not exists vehicles_created_by_idx on public.vehicles(created_by);
create index if not exists posts_vehicle_idx on public.posts(vehicle_id) where vehicle_id is not null;
create index if not exists post_likes_user_idx on public.post_likes(user_id);
create index if not exists post_comments_user_idx on public.post_comments(user_id);
create index if not exists enquiries_vehicle_idx on public.enquiries(vehicle_id) where vehicle_id is not null;
create index if not exists import_requests_user_idx on public.import_requests(user_id, created_at desc);
create index if not exists trade_ins_user_idx on public.trade_ins(user_id, created_at desc);
create index if not exists orders_vehicle_idx on public.orders(vehicle_id) where vehicle_id is not null;
create index if not exists payment_records_order_idx on public.payment_records(order_id, submitted_at desc);
create index if not exists payment_records_user_idx on public.payment_records(user_id, submitted_at desc);
create index if not exists deliveries_user_idx on public.deliveries(user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.vehicles enable row level security;
alter table public.posts enable row level security;
alter table public.saved_vehicles enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;
alter table public.enquiries enable row level security;
alter table public.import_requests enable row level security;
alter table public.trade_ins enable row level security;
alter table public.orders enable row level security;
alter table public.payment_records enable row level security;
alter table public.deliveries enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to anon, authenticated using (true);
drop policy if exists profiles_insert_self on public.profiles;
create policy profiles_insert_self on public.profiles for insert to authenticated with check (id = (select auth.uid()) and role = 'customer');
drop policy if exists profiles_update_self_or_staff on public.profiles;
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
for update to authenticated
using (id = (select auth.uid()) and role = 'customer')
with check (id = (select auth.uid()) and role = 'customer');
drop policy if exists profiles_update_staff on public.profiles;
create policy profiles_update_staff on public.profiles
for update to authenticated
using ((select mercpoint_private.is_mercpoint_staff()))
with check ((select mercpoint_private.is_mercpoint_staff()));

drop policy if exists vehicles_public_read on public.vehicles;
create policy vehicles_public_read on public.vehicles for select to anon, authenticated using (status in ('available','reserved') or (select mercpoint_private.is_mercpoint_staff()));
drop policy if exists vehicles_staff_insert on public.vehicles;
create policy vehicles_staff_insert on public.vehicles for insert to authenticated with check ((select mercpoint_private.is_mercpoint_staff()));
drop policy if exists vehicles_staff_update on public.vehicles;
create policy vehicles_staff_update on public.vehicles for update to authenticated using ((select mercpoint_private.is_mercpoint_staff())) with check ((select mercpoint_private.is_mercpoint_staff()));
drop policy if exists vehicles_staff_delete on public.vehicles;
create policy vehicles_staff_delete on public.vehicles for delete to authenticated using ((select mercpoint_private.is_mercpoint_staff()));

drop policy if exists posts_public_read on public.posts;
create policy posts_public_read on public.posts for select to anon, authenticated using (is_public or user_id = (select auth.uid()) or (select mercpoint_private.is_mercpoint_staff()));
drop policy if exists posts_insert_self on public.posts;
create policy posts_insert_self on public.posts for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists posts_update_owner_or_staff on public.posts;
create policy posts_update_owner_or_staff on public.posts for update to authenticated using (user_id = (select auth.uid()) or (select mercpoint_private.is_mercpoint_staff())) with check (user_id = (select auth.uid()) or (select mercpoint_private.is_mercpoint_staff()));
drop policy if exists posts_delete_owner_or_staff on public.posts;
create policy posts_delete_owner_or_staff on public.posts for delete to authenticated using (user_id = (select auth.uid()) or (select mercpoint_private.is_mercpoint_staff()));


drop policy if exists saved_vehicles_read_own on public.saved_vehicles;
create policy saved_vehicles_read_own on public.saved_vehicles
for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists saved_vehicles_insert_own on public.saved_vehicles;
create policy saved_vehicles_insert_own on public.saved_vehicles
for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists saved_vehicles_delete_own on public.saved_vehicles;
create policy saved_vehicles_delete_own on public.saved_vehicles
for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists post_likes_public_read on public.post_likes;
create policy post_likes_public_read on public.post_likes for select to anon, authenticated using (true);
drop policy if exists post_likes_insert_self on public.post_likes;
create policy post_likes_insert_self on public.post_likes for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists post_likes_delete_self_or_staff on public.post_likes;
create policy post_likes_delete_self_or_staff on public.post_likes for delete to authenticated using (user_id = (select auth.uid()) or (select mercpoint_private.is_mercpoint_staff()));

drop policy if exists post_comments_public_read on public.post_comments;
create policy post_comments_public_read on public.post_comments for select to anon, authenticated using (true);
drop policy if exists post_comments_insert_self on public.post_comments;
create policy post_comments_insert_self on public.post_comments for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists post_comments_delete_owner_or_staff on public.post_comments;
create policy post_comments_delete_owner_or_staff on public.post_comments for delete to authenticated using (user_id = (select auth.uid()) or (select mercpoint_private.is_mercpoint_staff()));

drop policy if exists enquiries_insert_self on public.enquiries;
create policy enquiries_insert_self on public.enquiries for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists enquiries_read_owner_or_staff on public.enquiries;
create policy enquiries_read_owner_or_staff on public.enquiries for select to authenticated using (user_id = (select auth.uid()) or (select mercpoint_private.is_mercpoint_staff()));
drop policy if exists enquiries_staff_update on public.enquiries;
create policy enquiries_staff_update on public.enquiries for update to authenticated using ((select mercpoint_private.is_mercpoint_staff())) with check ((select mercpoint_private.is_mercpoint_staff()));

drop policy if exists imports_insert_self on public.import_requests;
create policy imports_insert_self on public.import_requests for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists imports_read_owner_or_staff on public.import_requests;
create policy imports_read_owner_or_staff on public.import_requests for select to authenticated using (user_id = (select auth.uid()) or (select mercpoint_private.is_mercpoint_staff()));
drop policy if exists imports_staff_update on public.import_requests;
create policy imports_staff_update on public.import_requests for update to authenticated using ((select mercpoint_private.is_mercpoint_staff())) with check ((select mercpoint_private.is_mercpoint_staff()));

drop policy if exists tradeins_insert_self on public.trade_ins;
create policy tradeins_insert_self on public.trade_ins for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists tradeins_read_owner_or_staff on public.trade_ins;
create policy tradeins_read_owner_or_staff on public.trade_ins for select to authenticated using (user_id = (select auth.uid()) or (select mercpoint_private.is_mercpoint_staff()));
drop policy if exists tradeins_staff_update on public.trade_ins;
create policy tradeins_staff_update on public.trade_ins for update to authenticated using ((select mercpoint_private.is_mercpoint_staff())) with check ((select mercpoint_private.is_mercpoint_staff()));

drop policy if exists orders_read_owner_or_staff on public.orders;
create policy orders_read_owner_or_staff on public.orders for select to authenticated using (user_id = (select auth.uid()) or (select mercpoint_private.is_mercpoint_staff()));
drop policy if exists orders_staff_insert on public.orders;
create policy orders_staff_insert on public.orders for insert to authenticated with check ((select mercpoint_private.is_mercpoint_staff()));
drop policy if exists orders_staff_update on public.orders;
create policy orders_staff_update on public.orders for update to authenticated using ((select mercpoint_private.is_mercpoint_staff())) with check ((select mercpoint_private.is_mercpoint_staff()));

drop policy if exists payments_read_owner_or_staff on public.payment_records;
create policy payments_read_owner_or_staff on public.payment_records for select to authenticated using (user_id = (select auth.uid()) or (select mercpoint_private.is_mercpoint_staff()));
drop policy if exists payments_insert_own_order on public.payment_records;
create policy payments_insert_own_order on public.payment_records for insert to authenticated with check (user_id = (select auth.uid()) and exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));
drop policy if exists payments_staff_update on public.payment_records;
create policy payments_staff_update on public.payment_records for update to authenticated using ((select mercpoint_private.is_mercpoint_staff())) with check ((select mercpoint_private.is_mercpoint_staff()));

drop policy if exists deliveries_read_owner_or_staff on public.deliveries;
create policy deliveries_read_owner_or_staff on public.deliveries for select to authenticated using (user_id = (select auth.uid()) or (select mercpoint_private.is_mercpoint_staff()));
drop policy if exists deliveries_staff_insert on public.deliveries;
create policy deliveries_staff_insert on public.deliveries for insert to authenticated with check ((select mercpoint_private.is_mercpoint_staff()));
drop policy if exists deliveries_staff_update on public.deliveries;
create policy deliveries_staff_update on public.deliveries for update to authenticated using ((select mercpoint_private.is_mercpoint_staff())) with check ((select mercpoint_private.is_mercpoint_staff()));

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values (
  'mercpoint-media','mercpoint-media',true,125829120,
  array['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm','video/quicktime']
)
on conflict (id) do update
set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists mercpoint_media_public_read on storage.objects;
create policy mercpoint_media_public_read on storage.objects for select to anon, authenticated using (bucket_id = 'mercpoint-media');
drop policy if exists mercpoint_media_owner_upload on storage.objects;
create policy mercpoint_media_owner_upload on storage.objects for insert to authenticated with check (bucket_id = 'mercpoint-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists mercpoint_media_owner_delete on storage.objects;
create policy mercpoint_media_owner_delete on storage.objects for delete to authenticated using (bucket_id = 'mercpoint-media' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select mercpoint_private.is_mercpoint_staff())));

grant select on public.profiles, public.vehicles, public.posts, public.post_likes, public.post_comments to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.vehicles, public.posts, public.post_likes, public.post_comments to authenticated;
grant select, insert, delete on public.saved_vehicles to authenticated;
grant select, insert, update on public.enquiries, public.import_requests, public.trade_ins, public.orders, public.payment_records, public.deliveries to authenticated;

-- Starter catalogue uses actual featured-stock details from the public Mercpoint
-- showroom pages. Photos in the demo front end are illustrative placeholders.
-- Staff should refresh availability, photography and prices before relying on them.


-- The mercpoint_private schema must remain outside Supabase's exposed API schemas.
-- Public users can only invoke the staff-check helper indirectly through RLS policies.
