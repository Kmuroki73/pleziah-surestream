-- Phone + PIN sign-in for Pleziah. No SMS provider or OTP is used.
create extension if not exists pgcrypto;

create table if not exists public.pleziah_phone_accounts(
 phone_e164 text primary key check(phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
 auth_user_id uuid not null unique references auth.users(id) on delete cascade,
 pin_salt text not null,pin_hash text not null,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table if not exists public.pleziah_phone_rate_limits(
 phone_hash text primary key,window_started_at timestamptz not null default now(),
 attempts integer not null default 0,locked_until timestamptz
);
create table if not exists public.pleziah_member_consents(
 user_id uuid primary key references auth.users(id) on delete cascade,
 terms_version text not null,privacy_version text not null,
 age_declared_18_plus boolean not null default false,accepted_at timestamptz not null default now(),
 source text not null default 'web'
);
create table if not exists public.pleziah_member_profiles(
 user_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null default 'Pleziah member' check(char_length(display_name)<=80),
 bio text not null default '' check(char_length(bio)<=280),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
alter table public.pleziah_phone_accounts enable row level security;
alter table public.pleziah_phone_rate_limits enable row level security;
alter table public.pleziah_member_consents enable row level security;
alter table public.pleziah_member_profiles enable row level security;
revoke all on public.pleziah_phone_accounts,public.pleziah_phone_rate_limits,public.pleziah_member_consents from public,anon,authenticated;
grant all on public.pleziah_phone_accounts,public.pleziah_phone_rate_limits,public.pleziah_member_consents to service_role;
drop policy if exists pleziah_member_profile_read_own on public.pleziah_member_profiles;
create policy pleziah_member_profile_read_own on public.pleziah_member_profiles for select to authenticated using(user_id=auth.uid());
drop policy if exists pleziah_member_profile_insert_own on public.pleziah_member_profiles;
create policy pleziah_member_profile_insert_own on public.pleziah_member_profiles for insert to authenticated with check(user_id=auth.uid());
drop policy if exists pleziah_member_profile_update_own on public.pleziah_member_profiles;
create policy pleziah_member_profile_update_own on public.pleziah_member_profiles for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
grant select,insert,update on public.pleziah_member_profiles to authenticated;

create or replace function public.pleziah_consume_phone_auth_attempt(p_phone_hash text)
returns boolean language plpgsql security definer set search_path=public as $$
declare v public.pleziah_phone_rate_limits%rowtype;
begin
 if coalesce(length(p_phone_hash),0)<>64 then raise exception 'Invalid rate-limit key'; end if;
 insert into public.pleziah_phone_rate_limits(phone_hash,attempts) values(p_phone_hash,1) on conflict do nothing;
 select * into v from public.pleziah_phone_rate_limits where phone_hash=p_phone_hash for update;
 if v.locked_until is not null and v.locked_until>now() then return false; end if;
 if v.window_started_at<now()-interval '15 minutes' then
  update public.pleziah_phone_rate_limits set window_started_at=now(),attempts=1,locked_until=null where phone_hash=p_phone_hash;
  return true;
 end if;
 update public.pleziah_phone_rate_limits set attempts=attempts+1,
  locked_until=case when attempts+1>5 then now()+interval '15 minutes' else null end
  where phone_hash=p_phone_hash returning * into v;
 return v.attempts<=5;
end; $$;
revoke all on function public.pleziah_consume_phone_auth_attempt(text) from public,anon,authenticated;
grant execute on function public.pleziah_consume_phone_auth_attempt(text) to service_role;
