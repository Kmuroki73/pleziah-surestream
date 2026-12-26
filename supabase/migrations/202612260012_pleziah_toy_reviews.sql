-- Publicly visible, moderated member reviews for the Pleziah private R2 toy media.
create extension if not exists pgcrypto;
create table if not exists public.pleziah_toy_reviews(
 id uuid primary key default gen_random_uuid(),
 media_key text not null check(media_key like 'pleziah/pleziah/toys/%' and media_key !~ '(^|/)\.\.?(/|$)'),
 user_id uuid not null references auth.users(id) on delete cascade,
 rating integer not null check(rating between 1 and 5),
 body text not null check(char_length(trim(body)) between 5 and 1000),
 status text not null default 'pending' check(status in('pending','published','rejected')),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(media_key,user_id)
);
create index if not exists pleziah_toy_reviews_public_idx on public.pleziah_toy_reviews(media_key,status,created_at desc);
alter table public.pleziah_toy_reviews enable row level security;
drop policy if exists pleziah_toy_reviews_read on public.pleziah_toy_reviews;
create policy pleziah_toy_reviews_read on public.pleziah_toy_reviews for select to anon,authenticated using(status='published' or user_id=auth.uid() or public.is_pleziah_admin());
drop policy if exists pleziah_toy_reviews_insert_own on public.pleziah_toy_reviews;
create policy pleziah_toy_reviews_insert_own on public.pleziah_toy_reviews for insert to authenticated with check(user_id=auth.uid() and status='pending');
drop policy if exists pleziah_toy_reviews_update_own on public.pleziah_toy_reviews;
create policy pleziah_toy_reviews_update_own on public.pleziah_toy_reviews for update to authenticated using(user_id=auth.uid() and status='pending') with check(user_id=auth.uid() and status='pending');
revoke all on public.pleziah_toy_reviews from public,anon,authenticated;
grant select on public.pleziah_toy_reviews to anon,authenticated;
grant insert,update on public.pleziah_toy_reviews to authenticated;
grant all on public.pleziah_toy_reviews to service_role;

create or replace function public.pleziah_admin_moderate_toy_review(p_review_id uuid,p_status text)
returns boolean language plpgsql security definer set search_path=public as $$
begin
 if not public.is_pleziah_admin() then raise exception 'Pleziah administrator access required'; end if;
 if p_status not in('published','rejected') then raise exception 'Invalid moderation status'; end if;
 update public.pleziah_toy_reviews set status=p_status,updated_at=now() where id=p_review_id;
 return found;
end; $$;
revoke all on function public.pleziah_admin_moderate_toy_review(uuid,text) from public,anon;
grant execute on function public.pleziah_admin_moderate_toy_review(uuid,text) to authenticated;
