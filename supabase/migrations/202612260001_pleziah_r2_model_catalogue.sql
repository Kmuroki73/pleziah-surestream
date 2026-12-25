-- R2-backed model video catalogue for Pleziah.
-- Video bytes stay in Cloudflare R2. This table stores only catalogue metadata and explicit model links.
create extension if not exists pgcrypto;

create table if not exists public.pleziah_model_videos (
  id uuid primary key default gen_random_uuid(),
  storage_key text not null unique,
  lane text not null check (lane in ('models','shorts','other')),
  model_id text not null references public.pleziah_ai_models(id) on update cascade on delete restrict,
  title text not null check (char_length(trim(title)) between 1 and 160),
  caption text not null default '' check (char_length(caption) <= 1000),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pleziah_model_videos_r2_key check (
    storage_key like 'pleziah/pleziah/%'
    and storage_key !~ '(^|/)\.\.?(/|$)'
    and storage_key ~* '\.(mp4|m4v|mov|webm)$'
  )
);

create index if not exists pleziah_model_videos_public_idx
  on public.pleziah_model_videos(status, lane, sort_order, created_at desc);
create index if not exists pleziah_model_videos_model_idx
  on public.pleziah_model_videos(model_id, status);

alter table public.pleziah_model_videos enable row level security;

drop policy if exists pleziah_model_videos_public_read on public.pleziah_model_videos;
create policy pleziah_model_videos_public_read
  on public.pleziah_model_videos
  for select to anon, authenticated
  using (status = 'published' or public.is_pleziah_admin());

revoke all on table public.pleziah_model_videos from public, anon, authenticated;
grant select on public.pleziah_model_videos to anon, authenticated;

create or replace function public.admin_upsert_pleziah_model_video(
  p_storage_key text,
  p_lane text,
  p_model_id text,
  p_title text,
  p_caption text default '',
  p_status text default 'published',
  p_sort_order integer default 0
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if not public.is_pleziah_admin() then
    raise exception 'Administrator access required';
  end if;

  if p_storage_key is null
     or p_storage_key !~* '^pleziah/pleziah/.+\.(mp4|m4v|mov|webm)
     or p_storage_key ~ '(^|/)\.\.?(/|$)' then
    raise exception 'Storage key must point to a video inside the Pleziah R2 folder';
  end if;

  if p_lane not in ('models','shorts','other') then
    raise exception 'Invalid video lane';
  end if;

  if p_status not in ('draft','published','archived') then
    raise exception 'Invalid publication status';
  end if;

  if coalesce(char_length(trim(p_title)),0) < 1 or char_length(p_title) > 160
     or char_length(coalesce(p_caption,'')) > 1000 then
    raise exception 'Enter a valid video title and caption';
  end if;

  if not exists (
    select 1 from public.pleziah_ai_models
    where id = p_model_id
      and is_published = true
      and age_verified = true
      and age between 21 and 35
  ) then
    raise exception 'Choose a published model with verified adult age (21–35)';
  end if;

  insert into public.pleziah_model_videos
    (storage_key,lane,model_id,title,caption,status,sort_order,updated_at)
  values
    (p_storage_key,p_lane,p_model_id,trim(p_title),coalesce(trim(p_caption),''),p_status,coalesce(p_sort_order,0),now())
  on conflict (storage_key) do update set
    lane = excluded.lane,
    model_id = excluded.model_id,
    title = excluded.title,
    caption = excluded.caption,
    status = excluded.status,
    sort_order = excluded.sort_order,
    updated_at = now()
  returning id into v_id;

  return jsonb_build_object('ok',true,'id',v_id,'storage_key',p_storage_key,'status',p_status);
end;
$$;

revoke all on function public.admin_upsert_pleziah_model_video(text,text,text,text,text,text,integer) from public, anon;
grant execute on function public.admin_upsert_pleziah_model_video(text,text,text,text,text,text,integer) to authenticated;

comment on table public.pleziah_model_videos is
  'Metadata-only catalogue for videos stored in Cloudflare R2. Every published video must have an explicit, age-verified model_id. The member chatting with the model remains the recipient of eligible $0.25 rewards.';

     or p_storage_key ~ '(^|/)\.\.?(/|$)' then
    raise exception 'Storage key must point to a video inside the Pleziah R2 folder';
  end if;

  if p_lane not in ('models','shorts','other') then
    raise exception 'Invalid video lane';
  end if;

  if p_status not in ('draft','published','archived') then
    raise exception 'Invalid publication status';
  end if;

  if coalesce(char_length(trim(p_title)),0) < 1 or char_length(p_title) > 160
     or char_length(coalesce(p_caption,'')) > 1000 then
    raise exception 'Enter a valid video title and caption';
  end if;

  if not exists (
    select 1 from public.pleziah_ai_models
    where id = p_model_id
      and is_published = true
      and age_verified = true
      and age between 21 and 35
  ) then
    raise exception 'Choose a published model with verified adult age (21–35)';
  end if;

  insert into public.pleziah_model_videos
    (storage_key,lane,model_id,title,caption,status,sort_order,updated_at)
  values
    (p_storage_key,p_lane,p_model_id,trim(p_title),coalesce(trim(p_caption),''),p_status,coalesce(p_sort_order,0),now())
  on conflict (storage_key) do update set
    lane = excluded.lane,
    model_id = excluded.model_id,
    title = excluded.title,
    caption = excluded.caption,
    status = excluded.status,
    sort_order = excluded.sort_order,
    updated_at = now()
  returning id into v_id;

  return jsonb_build_object('ok',true,'id',v_id,'storage_key',p_storage_key,'status',p_status);
end;
$$;

revoke all on function public.admin_upsert_pleziah_model_video(text,text,text,text,text,text,integer) from public, anon;
grant execute on function public.admin_upsert_pleziah_model_video(text,text,text,text,text,text,integer) to authenticated;

comment on table public.pleziah_model_videos is
  'Metadata-only catalogue for videos stored in Cloudflare R2. Every published video must have an explicit, age-verified model_id. The member chatting with the model remains the recipient of eligible $0.25 rewards.';
