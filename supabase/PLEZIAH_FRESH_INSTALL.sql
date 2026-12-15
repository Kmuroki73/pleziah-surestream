-- PLEZIAH FRESH SUPABASE INSTALL
-- Project: drdadwecjokpeenkwaal.supabase.co
-- Run once in Supabase SQL Editor after creating the owner Auth user owenroki73@gmail.com.
-- This consolidates the app's existing migrations. Re-running is generally safe, but run once on the empty project.
-- AdultEmbed itself requires no key and no content table; Pleziah proxies its public v1 API through /api/adult-videos.
-- Do not enable adult distribution until compliant age assurance and market clearance are complete.


-- ============================================================================
-- SOURCE: supabase/migrations/202610250001_realyamal_phase12.sql
-- ============================================================================

-- REALYAMAL Phase 1–2: reservations and auditable manual payment submissions.
-- Apply in the intended Supabase project only after reviewing the project URL.
create extension if not exists pgcrypto;

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id text not null,
  tier text not null check (tier in ('standard','vip','vvip')),
  amount_kes integer not null check (amount_kes > 0),
  currency text not null default 'KES' check (currency = 'KES'),
  payment_method text not null check (payment_method in ('mpesa','paypal')),
  payment_status text not null default 'pending' check (payment_status in ('pending','submitted_for_verification','paid','failed','cancelled','refunded')),
  access_status text not null default 'locked' check (access_status in ('locked','active','expired','revoked')),
  access_starts_at timestamptz,
  access_expires_at timestamptz,
  provider_order_id text unique,
  provider_capture_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists reservations_user_idx on public.reservations(user_id, created_at desc);
create index if not exists reservations_event_tier_idx on public.reservations(event_id, tier) where payment_status in ('pending','submitted_for_verification','paid');

create table if not exists public.payment_submissions (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  method text not null check (method = 'mpesa_manual'),
  transaction_reference text not null,
  created_at timestamptz not null default now(),
  unique(method, transaction_reference)
);

alter table public.reservations enable row level security;
alter table public.payment_submissions enable row level security;

-- A customer can only create a pending, locked reservation for their own account.
drop policy if exists "users create own pending reservations" on public.reservations;
create policy "users create own pending reservations" on public.reservations
  for insert to authenticated with check (
    auth.uid() = user_id and payment_status = 'pending' and access_status = 'locked'
    and ((tier = 'standard' and amount_kes = 50) or (tier = 'vip' and amount_kes = 50) or (tier = 'vvip' and amount_kes = 100))
  );
drop policy if exists "users read own reservations" on public.reservations;
create policy "users read own reservations" on public.reservations for select to authenticated using (auth.uid() = user_id);
-- No client update/delete policy: only trusted server/admin processes may verify payment or grant access.

drop policy if exists "users submit own payment references" on public.payment_submissions;
create policy "users submit own payment references" on public.payment_submissions
  for insert to authenticated with check (
    auth.uid() = user_id and exists (
      select 1 from public.reservations r where r.id = reservation_id and r.user_id = auth.uid()
      and r.payment_status = 'pending' and r.payment_method = 'mpesa'
    )
  );
drop policy if exists "users read own payment submissions" on public.payment_submissions;
create policy "users read own payment submissions" on public.payment_submissions for select to authenticated using (auth.uid() = user_id);

create or replace function public.enforce_reservation_capacity()
returns trigger language plpgsql security definer set search_path = public as $$
declare seat_limit integer;
declare current_count integer;
begin
  seat_limit := case new.tier when 'vip' then 3000 when 'vvip' then 1000 when 'standard' then 6000 else 0 end;
  if tg_op = 'INSERT' and new.payment_status in ('pending','submitted_for_verification','paid') then
    perform pg_advisory_xact_lock(hashtext(new.event_id), hashtext(new.tier));
    select count(*) into current_count from public.reservations r
      where r.event_id = new.event_id and r.tier = new.tier
      and r.payment_status in ('pending','submitted_for_verification','paid');
    if current_count >= seat_limit then raise exception 'This seat tier is sold out for this event'; end if;
  end if;
  new.updated_at := now();
  return new;
end; $$;
drop trigger if exists reservations_capacity_trigger on public.reservations;
create trigger reservations_capacity_trigger before insert or update on public.reservations
for each row execute function public.enforce_reservation_capacity();

-- IMPORTANT: paid/access fields must only be changed by trusted server-side code/admin after provider verification.



-- ============================================================================
-- SOURCE: supabase/migrations/202610250020_realyamal_v20_social.sql
-- ============================================================================

-- REALYAMAL V20 additive social foundation. Review and apply to the intended Supabase project.
create table if not exists public.fan_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  handle text unique not null check (char_length(handle) between 3 and 24),
  display_name text not null default 'Football Fan',
  bio text not null default '' check (char_length(bio) <= 280),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.fan_stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  media_url text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);
create table if not exists public.fan_follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  followed_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);
create table if not exists public.fan_points_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  points integer not null check (points > 0),
  reason text not null check (reason in ('daily_active','story_posted','follow_created','reservation_paid','match_watched')),
  reference_id text,
  created_at timestamptz not null default now(),
  unique (user_id, reason, reference_id)
);
create index if not exists fan_stories_created_idx on public.fan_stories(created_at desc);
create index if not exists fan_stories_user_idx on public.fan_stories(user_id, created_at desc);
create index if not exists fan_follows_followed_idx on public.fan_follows(followed_id);
create index if not exists fan_points_user_idx on public.fan_points_ledger(user_id, created_at desc);
alter table public.fan_profiles enable row level security;
alter table public.fan_stories enable row level security;
alter table public.fan_follows enable row level security;
alter table public.fan_points_ledger enable row level security;
drop policy if exists "Profiles are publicly viewable" on public.fan_profiles;
create policy "Profiles are publicly viewable" on public.fan_profiles for select using (true);
drop policy if exists "Users manage their own profile" on public.fan_profiles;
create policy "Users manage their own profile" on public.fan_profiles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Unexpired stories are publicly viewable" on public.fan_stories;
create policy "Unexpired stories are publicly viewable" on public.fan_stories for select using (expires_at > now());
drop policy if exists "Users manage their own stories" on public.fan_stories;
create policy "Users manage their own stories" on public.fan_stories for insert with check (auth.uid() = user_id);
drop policy if exists "Users delete their own stories" on public.fan_stories;
create policy "Users delete their own stories" on public.fan_stories for delete using (auth.uid() = user_id);
drop policy if exists "Follows are viewable" on public.fan_follows;
create policy "Follows are viewable" on public.fan_follows for select using (true);
drop policy if exists "Users manage their own follows" on public.fan_follows;
create policy "Users manage their own follows" on public.fan_follows for all using (auth.uid() = follower_id) with check (auth.uid() = follower_id);
drop policy if exists "Users can view own points" on public.fan_points_ledger;
create policy "Users can view own points" on public.fan_points_ledger for select using (auth.uid() = user_id);
-- Point awards must be issued by trusted server-side logic, never by the browser.



-- ============================================================================
-- SOURCE: supabase/migrations/202610280001_pleziah_creator_platform.sql
-- ============================================================================

-- Pleziah creator profiles, private creator details, admin moderation and RLS.
-- Review and apply to the intended Supabase project. This migration is additive.
create extension if not exists pgcrypto;

create table if not exists public.pleziah_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.pleziah_creators (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 70),
  username text not null unique check (username ~ '^[A-Za-z0-9_]{3,24}$'),
  bio text not null default '' check (char_length(bio) <= 500),
  avatar_url text,
  content_categories text[] not null default '{}',
  session_price numeric(8,2) not null default 10 check (session_price >= 0 and session_price <= 10000),
  media_pack_enabled boolean not null default false,
  media_pack_price numeric(8,2) check (media_pack_price is null or (media_pack_price >= 0.5 and media_pack_price <= 10000)),
  is_approved boolean not null default false,
  is_published boolean not null default false,
  availability_status text not null default 'offline' check (availability_status in ('offline','available','live')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint media_pack_price_required check (not media_pack_enabled or media_pack_price is not null)
);

-- Sensitive eligibility/preferences and any future stream URL are deliberately separated
-- from the public-facing profile table.
create table if not exists public.pleziah_creator_private (
  creator_id uuid primary key references public.pleziah_creators(id) on delete cascade,
  age integer not null check (age >= 18 and age <= 99),
  sex text not null,
  preferred_sex text not null,
  content_preferences text[] not null default '{}',
  adult_consent_at timestamptz not null default now(),
  live_stream_url text,
  updated_at timestamptz not null default now()
);

create index if not exists pleziah_creators_public_idx on public.pleziah_creators(is_approved, is_published, created_at desc);
create index if not exists pleziah_creators_status_idx on public.pleziah_creators(availability_status);

alter table public.pleziah_admins enable row level security;
alter table public.pleziah_creators enable row level security;
alter table public.pleziah_creator_private enable row level security;

-- No direct client writes to creator/admin tables. Writes go through validated RPCs.
drop policy if exists "Pleziah public approved creator directory" on public.pleziah_creators;
create policy "Pleziah public approved creator directory"
on public.pleziah_creators for select to anon, authenticated
using ((is_approved = true and is_published = true) or user_id = (select auth.uid()));

drop policy if exists "Creators can read own private profile" on public.pleziah_creator_private;
create policy "Creators can read own private profile"
on public.pleziah_creator_private for select to authenticated
using (exists (select 1 from public.pleziah_creators c where c.id = creator_id and c.user_id = (select auth.uid())));

create or replace function public.is_pleziah_admin()
returns boolean
language sql stable security definer
set search_path = public, auth
as $$
  select exists (select 1 from public.pleziah_admins a where a.user_id = auth.uid());
$$;
revoke all on function public.is_pleziah_admin() from public;
grant execute on function public.is_pleziah_admin() to anon, authenticated;

drop function if exists public.submit_pleziah_creator_profile(text,text,text,text,integer,text,text,text[],text[],numeric,boolean,numeric);
create or replace function public.submit_pleziah_creator_profile(
  p_display_name text,
  p_username text,
  p_bio text default '',
  p_avatar_url text default null,
  p_age integer default null,
  p_sex text default null,
  p_preferred_sex text default null,
  p_content_preferences text[] default '{}',
  p_content_categories text[] default '{}',
  p_session_price numeric default 10,
  p_media_pack_enabled boolean default false,
  p_media_pack_price numeric default null,
  p_adult_consent boolean default false
)
returns uuid
language plpgsql security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
  v_creator_id uuid;
begin
  if v_uid is null then raise exception 'Sign in before submitting a creator profile.'; end if;
  if coalesce(p_adult_consent,false) is not true then raise exception 'Confirm adult eligibility and content rights before submitting.'; end if;
  if p_age is null or p_age < 18 or p_age > 99 then raise exception 'Creators must be at least 18 years old.'; end if;
  if coalesce(trim(p_sex),'') = '' or coalesce(trim(p_preferred_sex),'') = '' then raise exception 'Complete the identity and audience preference fields.'; end if;
  if coalesce(trim(p_display_name),'') = '' or p_username !~ '^[A-Za-z0-9_]{3,24}$' then raise exception 'Enter a display name and a valid username (3–24 letters, numbers or underscores).'; end if;
  if p_session_price < 0 or p_session_price > 10000 then raise exception 'Session price is outside the allowed range.'; end if;
  if p_media_pack_enabled and (p_media_pack_price is null or p_media_pack_price < 0.5 or p_media_pack_price > 10000) then raise exception 'Enter a valid media pack price.'; end if;
  if p_avatar_url is not null and p_avatar_url !~ '^https://[^[:space:]]+$' then raise exception 'Profile image URL must use HTTPS.'; end if;

  insert into public.pleziah_creators(user_id, display_name, username, bio, avatar_url, content_categories, session_price, media_pack_enabled, media_pack_price)
  values (v_uid, trim(p_display_name), lower(trim(p_username)), coalesce(p_bio,''), p_avatar_url, coalesce(p_content_categories,'{}'), p_session_price, coalesce(p_media_pack_enabled,false), case when p_media_pack_enabled then p_media_pack_price else null end)
  on conflict (user_id) do update set
    display_name = excluded.display_name,
    username = excluded.username,
    bio = excluded.bio,
    avatar_url = excluded.avatar_url,
    content_categories = excluded.content_categories,
    session_price = excluded.session_price,
    media_pack_enabled = excluded.media_pack_enabled,
    media_pack_price = excluded.media_pack_price,
    updated_at = now()
  returning id into v_creator_id;

  insert into public.pleziah_creator_private(creator_id, age, sex, preferred_sex, content_preferences, adult_consent_at)
  values (v_creator_id, p_age, trim(p_sex), trim(p_preferred_sex), coalesce(p_content_preferences,'{}'), now())
  on conflict (creator_id) do update set
    age = excluded.age,
    sex = excluded.sex,
    preferred_sex = excluded.preferred_sex,
    content_preferences = excluded.content_preferences,
    adult_consent_at = now(),
    updated_at = now();

  return v_creator_id;
end;
$$;
revoke all on function public.submit_pleziah_creator_profile(text,text,text,text,integer,text,text,text[],text[],numeric,boolean,numeric,boolean) from public;
grant execute on function public.submit_pleziah_creator_profile(text,text,text,text,integer,text,text,text[],text[],numeric,boolean,numeric,boolean) to authenticated;

create or replace function public.admin_list_pleziah_creators()
returns jsonb
language plpgsql stable security definer
set search_path = public, auth
as $$
declare v_result jsonb;
begin
  if not public.is_pleziah_admin() then raise exception 'Admin access required.'; end if;
  select coalesce(jsonb_agg(to_jsonb(c) || jsonb_build_object(
    'age', p.age, 'sex', p.sex, 'preferred_sex', p.preferred_sex,
    'content_preferences', p.content_preferences, 'live_stream_url', p.live_stream_url
  ) order by c.created_at desc), '[]'::jsonb)
  into v_result
  from public.pleziah_creators c left join public.pleziah_creator_private p on p.creator_id = c.id;
  return v_result;
end;
$$;
revoke all on function public.admin_list_pleziah_creators() from public;
grant execute on function public.admin_list_pleziah_creators() to authenticated;

create or replace function public.admin_set_pleziah_creator_status(
  p_creator_id uuid,
  p_is_approved boolean,
  p_is_published boolean,
  p_availability_status text,
  p_live_stream_url text default null
)
returns boolean
language plpgsql security definer
set search_path = public, auth
as $$
begin
  if not public.is_pleziah_admin() then raise exception 'Admin access required.'; end if;
  if p_availability_status not in ('offline','available','live') then raise exception 'Invalid availability status.'; end if;
  if p_is_published and not p_is_approved then raise exception 'Only approved profiles can be published.'; end if;
  if p_availability_status = 'live' and (p_live_stream_url is null or p_live_stream_url !~ '^https://[^[:space:]]+$') then
    raise exception 'A verified HTTPS live stream URL is required before marking a creator LIVE.';
  end if;
  update public.pleziah_creators set
    is_approved = p_is_approved,
    is_published = p_is_published,
    availability_status = p_availability_status,
    updated_at = now()
  where id = p_creator_id;
  if not found then raise exception 'Creator profile not found.'; end if;
  update public.pleziah_creator_private set live_stream_url = p_live_stream_url, updated_at = now() where creator_id = p_creator_id;
  return true;
end;
$$;
revoke all on function public.admin_set_pleziah_creator_status(uuid,boolean,boolean,text,text) from public;
grant execute on function public.admin_set_pleziah_creator_status(uuid,boolean,boolean,text,text) to authenticated;

-- Bootstrap the admin if the intended admin account already exists in Supabase Auth.
-- If it does not exist yet, create/sign in with that account and rerun this insert manually.
insert into public.pleziah_admins(user_id)
select id from auth.users where lower(email) = 'owenroki73@gmail.com'
on conflict (user_id) do nothing;

-- Media catalogue: public metadata is separated from private object paths.
create table if not exists public.pleziah_media (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.pleziah_creators(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 100),
  description text not null default '' check (char_length(description) <= 1000),
  thumbnail_url text,
  media_type text not null default 'video' check (media_type in ('video','media_pack')),
  price numeric(8,2) not null default 1 check (price >= 0.5 and price <= 10000),
  has_preview boolean not null default false,
  duration_seconds integer check (duration_seconds is null or duration_seconds >= 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.pleziah_media_private (
  media_id uuid primary key references public.pleziah_media(id) on delete cascade,
  preview_path text,
  premium_path text not null,
  updated_at timestamptz not null default now()
);
create index if not exists pleziah_media_creator_idx on public.pleziah_media(creator_id, created_at desc);
alter table public.pleziah_media enable row level security;
alter table public.pleziah_media_private enable row level security;

drop policy if exists "Public published media from approved creators" on public.pleziah_media;
create policy "Public published media from approved creators"
on public.pleziah_media for select to anon, authenticated
using (is_published = true and exists (select 1 from public.pleziah_creators c where c.id = creator_id and c.is_approved = true and c.is_published = true));
drop policy if exists "Creator can read own media metadata" on public.pleziah_media;
create policy "Creator can read own media metadata"
on public.pleziah_media for select to authenticated
using (exists (select 1 from public.pleziah_creators c where c.id = creator_id and c.user_id = (select auth.uid())));
drop policy if exists "Creator can read own private media paths" on public.pleziah_media_private;
create policy "Creator can read own private media paths"
on public.pleziah_media_private for select to authenticated
using (exists (select 1 from public.pleziah_media m join public.pleziah_creators c on c.id = m.creator_id where m.id = media_id and c.user_id = (select auth.uid())));

grant select on public.pleziah_creators, public.pleziah_media to anon, authenticated;
grant select on public.pleziah_creator_private, public.pleziah_media_private to authenticated;

drop function if exists public.submit_pleziah_media(text,text,text,text,text,text,numeric,integer);
create or replace function public.submit_pleziah_media(
  p_title text,
  p_description text,
  p_media_type text,
  p_thumbnail_url text,
  p_preview_path text,
  p_premium_path text,
  p_price numeric,
  p_duration_seconds integer default null,
  p_media_rights_confirmed boolean default false
)
returns uuid
language plpgsql security definer
set search_path = public, auth
as $$
declare v_creator_id uuid; v_media_id uuid; v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Sign in before uploading media.'; end if;
  if coalesce(p_media_rights_confirmed,false) is not true then raise exception 'Confirm that you have rights and consent for this media.'; end if;
  select id into v_creator_id from public.pleziah_creators where user_id = v_uid;
  if v_creator_id is null then raise exception 'Submit your creator profile before adding media.'; end if;
  if coalesce(trim(p_title),'') = '' or char_length(p_title) > 100 then raise exception 'Enter a valid media title.'; end if;
  if p_media_type not in ('video','media_pack') then raise exception 'Invalid media type.'; end if;
  if p_price < 0.5 or p_price > 10000 then raise exception 'Media price is outside the allowed range.'; end if;
  if p_premium_path is null or split_part(p_premium_path,'/',1) <> v_uid::text then raise exception 'Premium media must be uploaded into your private account folder.'; end if;
  if p_preview_path is not null and split_part(p_preview_path,'/',1) <> v_uid::text then raise exception 'Preview media must be uploaded into your private account folder.'; end if;
  if p_thumbnail_url is not null and p_thumbnail_url !~ '^https://[^[:space:]]+$' then raise exception 'Thumbnail URL must use HTTPS.'; end if;
  insert into public.pleziah_media(creator_id,title,description,thumbnail_url,media_type,price,has_preview,duration_seconds)
  values(v_creator_id,trim(p_title),coalesce(p_description,''),p_thumbnail_url,p_media_type,p_price,p_preview_path is not null,p_duration_seconds)
  returning id into v_media_id;
  insert into public.pleziah_media_private(media_id,preview_path,premium_path) values(v_media_id,p_preview_path,p_premium_path);
  return v_media_id;
end;
$$;
revoke all on function public.submit_pleziah_media(text,text,text,text,text,text,numeric,integer,boolean) from public;
grant execute on function public.submit_pleziah_media(text,text,text,text,text,text,numeric,integer,boolean) to authenticated;

create or replace function public.admin_list_pleziah_media()
returns jsonb language plpgsql stable security definer set search_path = public, auth
as $$ declare v_result jsonb;
begin
  if not public.is_pleziah_admin() then raise exception 'Admin access required.'; end if;
  select coalesce(jsonb_agg(to_jsonb(m) || jsonb_build_object('creator_name',c.display_name,'creator_username',c.username,'premium_path',p.premium_path,'preview_path',p.preview_path) order by m.created_at desc),'[]'::jsonb)
  into v_result from public.pleziah_media m join public.pleziah_creators c on c.id=m.creator_id left join public.pleziah_media_private p on p.media_id=m.id;
  return v_result;
end; $$;
revoke all on function public.admin_list_pleziah_media() from public;
grant execute on function public.admin_list_pleziah_media() to authenticated;

create or replace function public.admin_set_pleziah_media_status(p_media_id uuid,p_is_published boolean)
returns boolean language plpgsql security definer set search_path = public, auth
as $$
begin
  if not public.is_pleziah_admin() then raise exception 'Admin access required.'; end if;
  if p_is_published and not exists(select 1 from public.pleziah_media m join public.pleziah_creators c on c.id=m.creator_id where m.id=p_media_id and c.is_approved=true and c.is_published=true) then
    raise exception 'Publish the creator profile first.';
  end if;
  update public.pleziah_media set is_published=p_is_published,updated_at=now() where id=p_media_id;
  if not found then raise exception 'Media item not found.'; end if;
  return true;
end; $$;
revoke all on function public.admin_set_pleziah_media_status(uuid,boolean) from public;
grant execute on function public.admin_set_pleziah_media_status(uuid,boolean) to authenticated;

-- Storage buckets are created safely if they do not exist. Supabase Free's default
-- per-file cap is 50 MB; larger videos need a different upload/hosting strategy.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('creator-thumbnails','creator-thumbnails',true,5242880,array['image/jpeg','image/png','image/webp','image/avif']),
 ('video-previews','video-previews',false,52428800,array['video/mp4','video/webm','video/quicktime']),
 ('premium-videos','premium-videos',false,52428800,array['video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public=excluded.public, file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Public can read creator thumbnails" on storage.objects;
create policy "Public can read creator thumbnails" on storage.objects for select to anon, authenticated using (bucket_id='creator-thumbnails');
drop policy if exists "Creators upload own thumbnails" on storage.objects;
create policy "Creators upload own thumbnails" on storage.objects for insert to authenticated with check (bucket_id='creator-thumbnails' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Creators update own thumbnails" on storage.objects;
create policy "Creators update own thumbnails" on storage.objects for update to authenticated using (bucket_id='creator-thumbnails' and (storage.foldername(name))[1]=(select auth.uid())::text) with check (bucket_id='creator-thumbnails' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Creators delete own thumbnails" on storage.objects;
create policy "Creators delete own thumbnails" on storage.objects for delete to authenticated using (bucket_id='creator-thumbnails' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists "Creators upload own previews" on storage.objects;
create policy "Creators upload own previews" on storage.objects for insert to authenticated with check (bucket_id='video-previews' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Creators read own previews and admins read all" on storage.objects;
create policy "Creators read own previews and admins read all" on storage.objects for select to authenticated using (bucket_id='video-previews' and ((storage.foldername(name))[1]=(select auth.uid())::text or public.is_pleziah_admin()));
drop policy if exists "Creators update own previews" on storage.objects;
create policy "Creators update own previews" on storage.objects for update to authenticated using (bucket_id='video-previews' and (storage.foldername(name))[1]=(select auth.uid())::text) with check (bucket_id='video-previews' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Creators delete own previews" on storage.objects;
create policy "Creators delete own previews" on storage.objects for delete to authenticated using (bucket_id='video-previews' and (storage.foldername(name))[1]=(select auth.uid())::text);

drop policy if exists "Creators upload own premium videos" on storage.objects;
create policy "Creators upload own premium videos" on storage.objects for insert to authenticated with check (bucket_id='premium-videos' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Creators read own premium videos and admins read all" on storage.objects;
create policy "Creators read own premium videos and admins read all" on storage.objects for select to authenticated using (bucket_id='premium-videos' and ((storage.foldername(name))[1]=(select auth.uid())::text or public.is_pleziah_admin()));
drop policy if exists "Creators update own premium videos" on storage.objects;
create policy "Creators update own premium videos" on storage.objects for update to authenticated using (bucket_id='premium-videos' and (storage.foldername(name))[1]=(select auth.uid())::text) with check (bucket_id='premium-videos' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Creators delete own premium videos" on storage.objects;
create policy "Creators delete own premium videos" on storage.objects for delete to authenticated using (bucket_id='premium-videos' and (storage.foldername(name))[1]=(select auth.uid())::text);


-- Public preview clips can be signed only when the associated media is published
-- and its creator profile is approved/published. Full premium files remain private.
drop policy if exists "Public can access published creator previews" on storage.objects;
create policy "Public can access published creator previews" on storage.objects for select to anon, authenticated
using (bucket_id='video-previews' and exists (
  select 1 from public.pleziah_media_private mp
  join public.pleziah_media m on m.id=mp.media_id
  join public.pleziah_creators c on c.id=m.creator_id
  where mp.preview_path=name and m.is_published=true and c.is_approved=true and c.is_published=true
));

create or replace function public.public_pleziah_preview_paths(p_creator_id uuid)
returns jsonb language sql stable security definer set search_path = public, auth
as $$
  select coalesce(jsonb_agg(jsonb_build_object('media_id',m.id,'preview_path',mp.preview_path) order by m.created_at desc),'[]'::jsonb)
  from public.pleziah_media m
  join public.pleziah_media_private mp on mp.media_id=m.id
  join public.pleziah_creators c on c.id=m.creator_id
  where m.creator_id=p_creator_id and m.is_published=true and m.has_preview=true
    and c.is_approved=true and c.is_published=true and mp.preview_path is not null;
$$;
revoke all on function public.public_pleziah_preview_paths(uuid) from public;
grant execute on function public.public_pleziah_preview_paths(uuid) to anon, authenticated;


create or replace function public.is_public_pleziah_preview(p_path text)
returns boolean language sql stable security definer set search_path = public, auth
as $$
  select exists (
    select 1 from public.pleziah_media_private mp
    join public.pleziah_media m on m.id=mp.media_id
    join public.pleziah_creators c on c.id=m.creator_id
    where mp.preview_path=p_path and m.is_published=true and c.is_approved=true and c.is_published=true
  );
$$;
revoke all on function public.is_public_pleziah_preview(text) from public;
grant execute on function public.is_public_pleziah_preview(text) to anon, authenticated;
drop policy if exists "Public can access published creator previews" on storage.objects;
create policy "Public can access published creator previews" on storage.objects for select to anon, authenticated
using (bucket_id='video-previews' and public.is_public_pleziah_preview(name));



-- ============================================================================
-- SOURCE: supabase/migrations/202611020001_central_admin_elibrary.sql
-- ============================================================================

-- Additive SURESTREAM / PLEZIAH central administration and E-LIBRARY.
create extension if not exists pgcrypto;
create table if not exists public.elibrary_books (
 id uuid primary key default gen_random_uuid(), title text not null check(char_length(title) between 2 and 180), author text not null default '', description text not null default '', category text not null default 'General', price numeric(10,2) not null default 1500 check(price>=0), currency text not null default 'KES' check(currency='KES'), cover_path text, content_path text not null, content_type text not null check(content_type in('application/pdf','image/jpeg','image/png','image/webp')), is_published boolean not null default false, published_at timestamptz, expires_at timestamptz, created_by uuid references auth.users(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists elibrary_books_public_idx on public.elibrary_books(is_published,expires_at desc,created_at desc);
alter table public.elibrary_books enable row level security;
drop policy if exists "Public can view active E-Library listings" on public.elibrary_books;
create policy "Public can view active E-Library listings" on public.elibrary_books for select to anon,authenticated using(is_published and expires_at>now());
drop policy if exists "Admins manage E-Library books" on public.elibrary_books;
create policy "Admins manage E-Library books" on public.elibrary_books for all to authenticated using(public.is_pleziah_admin()) with check(public.is_pleziah_admin());
grant select on public.elibrary_books to anon,authenticated; grant insert,update,delete on public.elibrary_books to authenticated;

create table if not exists public.platform_orders (
 id uuid primary key default gen_random_uuid(), customer_id uuid not null references auth.users(id), product_type text not null check(product_type in('ebook','model_subscription','model_content','match_access','other')), product_id uuid, product_name text not null, amount numeric(10,2) not null check(amount>=0), currency text not null default 'KES', status text not null default 'pending' check(status in('pending','awaiting_verification','paid','rejected','cancelled')), payment_reference text, payer_name text, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists platform_orders_created_idx on public.platform_orders(created_at desc); alter table public.platform_orders enable row level security;
drop policy if exists "Customers view own orders" on public.platform_orders; create policy "Customers view own orders" on public.platform_orders for select to authenticated using(customer_id=auth.uid() or public.is_pleziah_admin());
drop policy if exists "Customers create own orders" on public.platform_orders; create policy "Customers create own orders" on public.platform_orders for insert to authenticated with check(customer_id=auth.uid());
drop policy if exists "Admins update platform orders" on public.platform_orders; create policy "Admins update platform orders" on public.platform_orders for update to authenticated using(public.is_pleziah_admin()) with check(public.is_pleziah_admin()); grant select,insert,update on public.platform_orders to authenticated;

create table if not exists public.platform_payments (
 id uuid primary key default gen_random_uuid(), order_id uuid not null references public.platform_orders(id), customer_id uuid not null references auth.users(id), product_type text not null, product_id uuid, product_name text not null, amount numeric(10,2) not null, currency text not null default 'KES', method text not null default 'I&M Bank Paybill', transaction_reference text, status text not null default 'pending' check(status in('pending','verified','rejected')), verified_by uuid references auth.users(id), verified_at timestamptz, created_at timestamptz not null default now()
);
create index if not exists platform_payments_created_idx on public.platform_payments(created_at desc); alter table public.platform_payments enable row level security;
drop policy if exists "Admins manage platform payments" on public.platform_payments; create policy "Admins manage platform payments" on public.platform_payments for all to authenticated using(public.is_pleziah_admin()) with check(public.is_pleziah_admin());
drop policy if exists "Customers view own platform payments" on public.platform_payments; create policy "Customers view own platform payments" on public.platform_payments for select to authenticated using(customer_id=auth.uid()); grant select,insert,update on public.platform_payments to authenticated;

create table if not exists public.platform_entitlements (
 id uuid primary key default gen_random_uuid(), customer_id uuid not null references auth.users(id) on delete cascade, product_type text not null, product_id uuid not null, order_id uuid not null references public.platform_orders(id), granted_at timestamptz not null default now(), unique(customer_id,product_type,product_id)
); alter table public.platform_entitlements enable row level security;
drop policy if exists "Customers read own entitlements" on public.platform_entitlements; create policy "Customers read own entitlements" on public.platform_entitlements for select to authenticated using(customer_id=auth.uid() or public.is_pleziah_admin());
drop policy if exists "Admins manage entitlements" on public.platform_entitlements; create policy "Admins manage entitlements" on public.platform_entitlements for all to authenticated using(public.is_pleziah_admin()) with check(public.is_pleziah_admin()); grant select,insert,update,delete on public.platform_entitlements to authenticated;

create or replace function public.admin_verify_platform_payment(p_payment_id uuid,p_approve boolean) returns boolean language plpgsql security definer set search_path=public,auth as $$
declare p public.platform_payments%rowtype; o public.platform_orders%rowtype;
begin if not public.is_pleziah_admin() then raise exception 'Admin access required'; end if; select * into p from public.platform_payments where id=p_payment_id for update; if not found then raise exception 'Payment not found'; end if; select * into o from public.platform_orders where id=p.order_id for update;
if p_approve then update public.platform_payments set status='verified',verified_by=auth.uid(),verified_at=now() where id=p_payment_id; update public.platform_orders set status='paid',updated_at=now() where id=o.id; if o.product_id is not null then insert into public.platform_entitlements(customer_id,product_type,product_id,order_id) values(o.customer_id,o.product_type,o.product_id,o.id) on conflict do nothing; end if;
else update public.platform_payments set status='rejected',verified_by=auth.uid(),verified_at=now() where id=p_payment_id; update public.platform_orders set status='rejected',updated_at=now() where id=o.id; end if; return true; end; $$;
revoke all on function public.admin_verify_platform_payment(uuid,boolean) from public; grant execute on function public.admin_verify_platform_payment(uuid,boolean) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('elibrary-private','elibrary-private',false,52428800,array['application/pdf','image/jpeg','image/png','image/webp']) on conflict(id) do update set public=false,file_size_limit=52428800,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "E-Library admins upload files" on storage.objects; create policy "E-Library admins upload files" on storage.objects for insert to authenticated with check(bucket_id='elibrary-private' and public.is_pleziah_admin());
drop policy if exists "E-Library admins update files" on storage.objects; create policy "E-Library admins update files" on storage.objects for update to authenticated using(bucket_id='elibrary-private' and public.is_pleziah_admin()) with check(bucket_id='elibrary-private' and public.is_pleziah_admin());
drop policy if exists "E-Library admins delete files" on storage.objects; create policy "E-Library admins delete files" on storage.objects for delete to authenticated using(bucket_id='elibrary-private' and public.is_pleziah_admin());
drop policy if exists "E-Library entitled customers read files" on storage.objects; create policy "E-Library entitled customers read files" on storage.objects for select to authenticated using(bucket_id='elibrary-private' and (public.is_pleziah_admin() or exists(select 1 from public.elibrary_books b join public.platform_entitlements e on e.product_id=b.id and e.product_type='ebook' where e.customer_id=auth.uid() and (b.content_path=name or b.cover_path=name))));

create table if not exists public.platform_settings(setting_key text primary key,setting_value jsonb not null default '{}'::jsonb,updated_by uuid references auth.users(id),updated_at timestamptz not null default now()); alter table public.platform_settings enable row level security;
drop policy if exists "Admins manage platform settings" on public.platform_settings; create policy "Admins manage platform settings" on public.platform_settings for all to authenticated using(public.is_pleziah_admin()) with check(public.is_pleziah_admin()); grant select,insert,update,delete on public.platform_settings to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('elibrary-covers','elibrary-covers',true,5242880,array['image/jpeg','image/png','image/webp']) on conflict(id) do update set public=true,file_size_limit=5242880,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Public read E-Library covers" on storage.objects; create policy "Public read E-Library covers" on storage.objects for select to anon,authenticated using(bucket_id='elibrary-covers');
drop policy if exists "Admins upload E-Library covers" on storage.objects; create policy "Admins upload E-Library covers" on storage.objects for insert to authenticated with check(bucket_id='elibrary-covers' and public.is_pleziah_admin());
drop policy if exists "Admins update E-Library covers" on storage.objects; create policy "Admins update E-Library covers" on storage.objects for update to authenticated using(bucket_id='elibrary-covers' and public.is_pleziah_admin()) with check(bucket_id='elibrary-covers' and public.is_pleziah_admin());
drop policy if exists "Admins delete E-Library covers" on storage.objects; create policy "Admins delete E-Library covers" on storage.objects for delete to authenticated using(bucket_id='elibrary-covers' and public.is_pleziah_admin());
-- Security-definer entitlement check deliberately ignores public listing expiry,
-- so a verified buyer keeps access after the 24-hour listing window closes.
create or replace function public.can_read_elibrary_object(p_object_path text)
returns boolean language sql stable security definer set search_path=public,auth as $$
 select public.is_pleziah_admin() or exists(
  select 1 from public.elibrary_books b
  join public.platform_entitlements e on e.product_id=b.id and e.product_type='ebook'
  where e.customer_id=auth.uid() and b.content_path=p_object_path
 );
$$;
revoke all on function public.can_read_elibrary_object(text) from public;
grant execute on function public.can_read_elibrary_object(text) to authenticated;
drop policy if exists "E-Library entitled customers read files" on storage.objects;
create policy "E-Library entitled customers read files" on storage.objects for select to authenticated
using(bucket_id='elibrary-private' and public.can_read_elibrary_object(name));



-- ============================================================================
-- SOURCE: supabase/migrations/202611070001_pleziah_v36_catalogues.sql
-- ============================================================================

-- PLEZIAH V36 catalogue migration. Additive; payment verification RPC unchanged.
begin;
create table if not exists public.platform_catalog_items (
 id uuid primary key default gen_random_uuid(),
 item_type text not null check(item_type in('software','source_code','adult_shop')),
 title text not null check(char_length(title) between 2 and 180),
 slug text not null unique check(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 description text not null default '', category text not null default 'General',
 price numeric(10,2) not null default 0 check(price>=0),
 currency text not null default 'KES' check(currency='KES'),
 cover_url text, external_url text, affiliate_url text,
 status text not null default 'draft' check(status in('draft','published','archived')),
 metadata jsonb not null default '{}'::jsonb, created_by uuid references auth.users(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists platform_catalog_items_type_status_idx on public.platform_catalog_items(item_type,status,created_at desc);
alter table public.platform_catalog_items enable row level security;
drop policy if exists "Public can view published catalogue items" on public.platform_catalog_items;
create policy "Public can view published catalogue items" on public.platform_catalog_items for select to anon,authenticated using(status='published');
drop policy if exists "Admins manage catalogue items" on public.platform_catalog_items;
create policy "Admins manage catalogue items" on public.platform_catalog_items for all to authenticated using(public.is_pleziah_admin()) with check(public.is_pleziah_admin());
grant select on public.platform_catalog_items to anon,authenticated;
grant insert,update,delete on public.platform_catalog_items to authenticated;
alter table public.platform_orders drop constraint if exists platform_orders_product_type_check;
alter table public.platform_orders add constraint platform_orders_product_type_check check(product_type in('ebook','model_subscription','model_content','match_access','other','software','source_code','adult_shop'));
commit;



-- ============================================================================
-- SOURCE: supabase/migrations/202611070002_pleziah_story_content_flags.sql
-- ============================================================================

-- V36: explicit-content metadata for creator story previews.
-- Apply once after the V36 catalogue migration.
alter table if exists public.pleziah_media
  add column if not exists is_explicit boolean not null default false;

comment on column public.pleziah_media.is_explicit is
  'Creator/admin moderation flag. Explicit previews must display an age/consent gate before playback.';



-- ============================================================================
-- SOURCE: supabase/migrations/202612110001_pleziah_sports_launch.sql
-- ============================================================================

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



-- ============================================================================
-- SOURCE: supabase/migrations/202612110005_pleziah_v5_worlds.sql
-- ============================================================================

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
as $$
  select
    count(*) filter (where choice='home'),
    count(*) filter (where choice='away'),
    (select p.choice from public.pleziah_predictions p where p.event_id=p_event_id and p.user_id=auth.uid() limit 1)
  from public.pleziah_predictions
  where event_id=p_event_id;
$$;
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



-- ============================================================================
-- SOURCE: supabase/migrations/202612120007_pleziah_v7_media.sql
-- ============================================================================

-- Pleziah V7: allow fan-uploaded image and video stories.
alter table public.pleziah_shorts
  add column if not exists media_type text not null default 'video'
  check (media_type in ('video','image'));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values(
 'pleziah-shorts','pleziah-shorts',true,104857600,
 array['video/mp4','video/webm','video/quicktime','video/x-m4v','image/jpeg','image/png','image/webp','image/gif']
)
on conflict(id) do update
set public=true,
    file_size_limit=104857600,
    allowed_mime_types=excluded.allowed_mime_types;



-- ============================================================================
-- SOURCE: supabase/migrations/202612120010_pleziah_v10_launch.sql
-- ============================================================================

-- Pleziah V10 final launch migration: make the public Shorts media bucket consistent.
-- Safe to run more than once. Requires the V5 Pleziah tables to exist.
alter table public.pleziah_shorts
  add column if not exists media_type text not null default 'video'
  check (media_type in ('video','image'));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values (
  'pleziah-shorts',
  'pleziah-shorts',
  true,
  104857600,
  array[
    'image/jpeg','image/png','image/webp','image/gif',
    'video/mp4','video/webm','video/quicktime','video/x-m4v'
  ]
)
on conflict (id) do update
set public=true,
    file_size_limit=excluded.file_size_limit,
    allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Public can view Pleziah short files" on storage.objects;
create policy "Public can view Pleziah short files"
  on storage.objects for select
  using (bucket_id='pleziah-shorts');

drop policy if exists "Members can upload Pleziah short files" on storage.objects;
create policy "Members can upload Pleziah short files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id='pleziah-shorts'
    and (storage.foldername(name))[1]=auth.uid()::text
  );

drop policy if exists "Members can delete own Pleziah short files" on storage.objects;
create policy "Members can delete own Pleziah short files"
  on storage.objects for delete to authenticated
  using (
    bucket_id='pleziah-shorts'
    and (storage.foldername(name))[1]=auth.uid()::text
  );



-- ============================================================================
-- SOURCE: supabase/migrations/202612120015_pleziah_shorts_adult_catalogue.sql
-- ============================================================================

-- Pleziah Shorts and adult catalogue launch repair.
-- Idempotent: safe to apply after the earlier V5/V7/V10 migrations.

alter table public.pleziah_shorts
  add column if not exists media_type text not null default 'video'
  check (media_type in ('video','image'));

grant select on public.pleziah_shorts, public.pleziah_short_comments to anon, authenticated;
grant insert on public.pleziah_shorts, public.pleziah_short_comments to authenticated;
grant delete on public.pleziah_shorts to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values (
  'pleziah-shorts','pleziah-shorts',true,104857600,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime','video/x-m4v']
)
on conflict(id) do update set
  public=true,
  file_size_limit=104857600,
  allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "Public can view Pleziah short files" on storage.objects;
create policy "Public can view Pleziah short files"
  on storage.objects for select using (bucket_id='pleziah-shorts');
drop policy if exists "Members can upload Pleziah short files" on storage.objects;
create policy "Members can upload Pleziah short files"
  on storage.objects for insert to authenticated
  with check (bucket_id='pleziah-shorts' and (storage.foldername(name))[1]=(select auth.uid())::text);
drop policy if exists "Members can delete own Pleziah short files" on storage.objects;
create policy "Members can delete own Pleziah short files"
  on storage.objects for delete to authenticated
  using (bucket_id='pleziah-shorts' and (storage.foldername(name))[1]=(select auth.uid())::text);

-- Public adult pages may only enumerate approved, published profiles/media.
grant select on public.pleziah_creators, public.pleziah_media to anon, authenticated;
grant execute on function public.public_pleziah_preview_paths(uuid) to anon, authenticated;



-- ============================================================================
-- SOURCE: supabase/migrations/202612120030_pleziah_adult_first_worlds.sql
-- ============================================================================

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



-- ============================================================================
-- SOURCE: supabase/migrations/202612120040_pleziah_bundled_comments.sql
-- ============================================================================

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



-- ============================================================================
-- SOURCE: supabase/migrations/202612120040_pleziah_one_dollar_access.sql
-- ============================================================================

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



-- ============================================================================
-- SOURCE: supabase/migrations/202612120050_pleziah_shorts_challenges_shop.sql
-- ============================================================================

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



-- ============================================================================
-- SOURCE: supabase/migrations/202612150001_pleziah_admin_video_studio.sql
-- ============================================================================

-- Owner-only Video Studio publishing controls.
-- The authenticated owner is checked through the existing is_pleziah_admin() registry.
grant select,insert,update,delete on public.pleziah_shorts to authenticated;
drop policy if exists "Pleziah admins manage Shorts" on public.pleziah_shorts;
create policy "Pleziah admins manage Shorts"
  on public.pleziah_shorts for all to authenticated
  using (public.is_pleziah_admin())
  with check (public.is_pleziah_admin());

-- Keep owner uploads in the existing public Shorts bucket. The browser still
-- uploads under auth.uid()/studio/*; this policy also permits owner moderation.
drop policy if exists "Pleziah admins manage Shorts files" on storage.objects;
create policy "Pleziah admins manage Shorts files"
  on storage.objects for all to authenticated
  using (bucket_id='pleziah-shorts' and public.is_pleziah_admin())
  with check (bucket_id='pleziah-shorts' and public.is_pleziah_admin());



-- ============================================================================
-- PLEZIAH FRESH-PROJECT COMPLETION: categories, advertising and admin bootstrap
-- ============================================================================

-- Navigation taxonomy: the UI can read these labels and route keys from one source.
create table if not exists public.pleziah_content_categories (
  slug text primary key,
  label text not null,
  route text not null,
  sort_order integer not null default 0,
  is_enabled boolean not null default true,
  created_at timestamptz not null default now()
);
insert into public.pleziah_content_categories(slug,label,route,sort_order) values
 ('for-you','For You','/adult/shorts?feed=for-you',1),
 ('explore','Explore','/adult/shorts?feed=explore',2),
 ('live','Live','/adult',3),
 ('xxxshorts','XXXShorts','/adult/shorts',4),
 ('erotic-books','Erotic Books','/library',5),
 ('fetish','Fetish','/adult/shorts?feed=fetish',6),
 ('toys','Toys','/toys',7),
 ('games','Games','/sports',8)
on conflict(slug) do update set label=excluded.label,route=excluded.route,sort_order=excluded.sort_order,is_enabled=true;
alter table public.pleziah_content_categories enable row level security;
drop policy if exists "Public can read enabled Pleziah categories" on public.pleziah_content_categories;
create policy "Public can read enabled Pleziah categories" on public.pleziah_content_categories
 for select to anon,authenticated using(is_enabled=true);
drop policy if exists "Admins manage Pleziah categories" on public.pleziah_content_categories;
create policy "Admins manage Pleziah categories" on public.pleziah_content_categories
 for all to authenticated using(public.is_pleziah_admin()) with check(public.is_pleziah_admin());
grant select on public.pleziah_content_categories to anon,authenticated;
grant insert,update,delete on public.pleziah_content_categories to authenticated;

-- Page-level placements only. AdultEmbed player ads remain inside their own iframe
-- and must never be covered, hidden, cropped or overlaid.
create table if not exists public.pleziah_ad_placements (
 id uuid primary key default gen_random_uuid(),
 placement_key text not null check(placement_key in
  ('home_hero','desktop_sidebar','shorts_between_feed','shorts_after_five','live_page_banner','library_banner','toys_banner')),
 title text not null,
 image_url text,
 destination_url text,
 sponsor_name text,
 placement_kind text not null default 'image_banner' check(placement_kind in ('image_banner','text_sponsor')),
 starts_at timestamptz,
 ends_at timestamptz,
 is_active boolean not null default false,
 priority integer not null default 100,
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(destination_url is null or destination_url ~ '^https://'),
 check(image_url is null or image_url ~ '^https://'),
 check(ends_at is null or starts_at is null or ends_at>starts_at)
);
create index if not exists pleziah_ad_placements_live_idx on public.pleziah_ad_placements(placement_key,is_active,priority);
alter table public.pleziah_ad_placements enable row level security;
drop policy if exists "Public can read active Pleziah page ads" on public.pleziah_ad_placements;
create policy "Public can read active Pleziah page ads" on public.pleziah_ad_placements
 for select to anon,authenticated using(is_active=true and (starts_at is null or starts_at<=now()) and (ends_at is null or ends_at>now()));
drop policy if exists "Admins manage Pleziah page ads" on public.pleziah_ad_placements;
create policy "Admins manage Pleziah page ads" on public.pleziah_ad_placements
 for all to authenticated using(public.is_pleziah_admin()) with check(public.is_pleziah_admin());
grant select on public.pleziah_ad_placements to anon,authenticated;
grant insert,update,delete on public.pleziah_ad_placements to authenticated;

-- A small settings table for feed cadence and site-wide switches. Sensitive switches
-- are owner-managed and are not used to bypass the adult market/age gate.
create table if not exists public.pleziah_site_settings (
 setting_key text primary key,
 setting_value jsonb not null default '{}'::jsonb,
 updated_by uuid references auth.users(id) on delete set null,
 updated_at timestamptz not null default now()
);
insert into public.pleziah_site_settings(setting_key,setting_value) values
 ('shorts_live_interstitial_every','5'::jsonb),
 ('adult_catalogue_provider','"adultembed"'::jsonb),
 ('adult_catalogue_enabled','false'::jsonb),
 ('adult_page_ads_enabled','false'::jsonb)
on conflict(setting_key) do nothing;
alter table public.pleziah_site_settings enable row level security;
drop policy if exists "Admins manage Pleziah site settings" on public.pleziah_site_settings;
create policy "Admins manage Pleziah site settings" on public.pleziah_site_settings
 for all to authenticated using(public.is_pleziah_admin()) with check(public.is_pleziah_admin());
grant select,insert,update,delete on public.pleziah_site_settings to authenticated;

-- User interest and saved-video tables are available for account-synced preferences;
-- guest preferences can continue using local browser storage.
create table if not exists public.pleziah_user_preferences (
 user_id uuid primary key references auth.users(id) on delete cascade,
 interests text[] not null default '{}',
 preferred_orientation text not null default 'all' check(preferred_orientation in ('all','straight','gay','trans','bi')),
 landscape_on_mobile boolean not null default false,
 updated_at timestamptz not null default now()
);
create table if not exists public.pleziah_saved_videos (
 user_id uuid not null references auth.users(id) on delete cascade,
 provider text not null default 'adultembed',
 provider_video_id text not null,
 title text not null default '',
 thumbnail_url text,
 created_at timestamptz not null default now(),
 primary key(user_id,provider,provider_video_id)
);
alter table public.pleziah_user_preferences enable row level security;
alter table public.pleziah_saved_videos enable row level security;
drop policy if exists "Users manage own Pleziah preferences" on public.pleziah_user_preferences;
create policy "Users manage own Pleziah preferences" on public.pleziah_user_preferences
 for all to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
drop policy if exists "Users manage own saved Pleziah videos" on public.pleziah_saved_videos;
create policy "Users manage own saved Pleziah videos" on public.pleziah_saved_videos
 for all to authenticated using(auth.uid()=user_id) with check(auth.uid()=user_id);
grant select,insert,update,delete on public.pleziah_user_preferences,public.pleziah_saved_videos to authenticated;

-- Add administrator moderation permissions to queues and affiliate inventory.
drop policy if exists "Pleziah admins moderate Shorts comments" on public.pleziah_short_comments;
create policy "Pleziah admins moderate Shorts comments" on public.pleziah_short_comments
 for all to authenticated using(public.is_pleziah_admin()) with check(public.is_pleziah_admin());
grant delete on public.pleziah_short_comments to authenticated;

drop policy if exists "Pleziah admins manage challenges" on public.pleziah_challenges;
create policy "Pleziah admins manage challenges" on public.pleziah_challenges
 for all to authenticated using(public.is_pleziah_admin()) with check(public.is_pleziah_admin());
grant update,delete on public.pleziah_challenges to authenticated;

drop policy if exists "Pleziah admins manage affiliate products" on public.pleziah_affiliate_products;
create policy "Pleziah admins manage affiliate products" on public.pleziah_affiliate_products
 for all to authenticated using(public.is_pleziah_admin()) with check(public.is_pleziah_admin());
grant insert,update,delete on public.pleziah_affiliate_products to authenticated;

drop policy if exists "Pleziah admins moderate product reviews" on public.pleziah_product_reviews;
create policy "Pleziah admins moderate product reviews" on public.pleziah_product_reviews
 for all to authenticated using(public.is_pleziah_admin()) with check(public.is_pleziah_admin());
grant delete on public.pleziah_product_reviews to authenticated;

-- Owner bootstrap. Create the Auth user before running this script. If it is created
-- after the script, execute this INSERT once from SQL Editor after creating the user.
insert into public.pleziah_admins(user_id)
select id from auth.users where lower(email)='owenroki73@gmail.com'
on conflict(user_id) do nothing;

-- Explicit grants for the owner dashboard and read-only public catalogues.
grant select,insert,update,delete on public.pleziah_admins to authenticated;
grant select,insert,update,delete on public.pleziah_creators,public.pleziah_creator_private,
 public.pleziah_media,public.pleziah_media_private to authenticated;
grant select,insert,update,delete on public.platform_catalog_items to authenticated;
grant select,insert,update,delete on public.elibrary_books to authenticated;
grant select,insert,update,delete on public.platform_orders,public.platform_payments,
 public.platform_entitlements,public.platform_settings to authenticated;
grant select on public.pleziah_live_sessions,public.pleziah_short_trending to anon,authenticated;

-- All admin functions continue to require membership in pleziah_admins.
-- No public write access is granted to payment verification or premium media paths.


-- ============================================================================
-- SECURITY HARDENING FOR FRESH INSTALL
-- Remove permissive legacy Shorts policies from earlier app versions. The final
-- model is: visitors see published Shorts; creators submit rights-confirmed items
-- into moderation; only admins can publish/reject.
-- ============================================================================
drop policy if exists "Anyone can read Pleziah shorts" on public.pleziah_shorts;
drop policy if exists "Signed-in fans can post Pleziah shorts" on public.pleziah_shorts;
drop policy if exists "Public can view Pleziah shorts" on public.pleziah_shorts;
drop policy if exists "Members can upload own Pleziah shorts" on public.pleziah_shorts;
drop policy if exists "Members can submit own Pleziah shorts" on public.pleziah_shorts;
drop policy if exists "Public can view published Pleziah shorts" on public.pleziah_shorts;
drop policy if exists "Owners can view own Pleziah shorts" on public.pleziah_shorts;
create policy "Public can view published Pleziah shorts"
 on public.pleziah_shorts for select to anon,authenticated
 using(publication_status='published');
create policy "Owners can view own Pleziah shorts"
 on public.pleziah_shorts for select to authenticated
 using(auth.uid()=user_id);
create policy "Members can submit own Pleziah shorts"
 on public.pleziah_shorts for insert to authenticated
 with check(auth.uid()=user_id and publication_status='pending_review' and source_rights_confirmed=true);
grant select on public.pleziah_shorts to anon,authenticated;
grant insert,delete on public.pleziah_shorts to authenticated;

-- Order creation must never let a browser mark its own order as paid.
drop policy if exists "Customers create own orders" on public.platform_orders;
create policy "Customers create own pending orders"
 on public.platform_orders for insert to authenticated
 with check(customer_id=auth.uid() and status='pending');

-- Creator live-session listings are public only when published; owner moderation
-- remains behind the same server-verified admin registry.
drop policy if exists "Admins manage Pleziah live sessions" on public.pleziah_live_sessions;
create policy "Admins manage Pleziah live sessions"
 on public.pleziah_live_sessions for all to authenticated
 using(public.is_pleziah_admin()) with check(public.is_pleziah_admin());

-- Reassert the owner-only admin registry. RLS intentionally has no self-service
-- insert policy: users cannot promote themselves from the browser.
alter table public.pleziah_admins enable row level security;


-- ============================================================================
-- V25 live-session publishing permissions (RLS still restricts writes to Pleziah admins).
grant insert, update, delete on public.pleziah_live_sessions to authenticated;
