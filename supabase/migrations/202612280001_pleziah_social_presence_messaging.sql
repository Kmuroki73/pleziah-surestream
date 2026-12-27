-- Pleziah social layer: member presence, mutual connections, matching and private direct messages.
-- Existing Shorts and media tables are intentionally unchanged.
begin;

create table if not exists public.pleziah_member_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Pleziah Member' check(char_length(display_name) between 1 and 70),
  bio text not null default '' check(char_length(bio)<=500),
  avatar_url text,
  is_discoverable boolean not null default true,
  show_online_status boolean not null default true,
  share_connection_activity boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.pleziah_member_profiles drop column if exists gender;
alter table public.pleziah_member_profiles drop column if exists interests;
alter table public.pleziah_user_preferences add column if not exists interested_in text[] not null default '{}'::text[];
alter table public.pleziah_user_preferences add column if not exists gender text;
alter table public.pleziah_live_sessions add column if not exists description text not null default '';

do $$ begin
 if not exists(select 1 from pg_constraint where conrelid='public.pleziah_user_preferences'::regclass and conname='pleziah_user_preferences_interested_in_allowed') then
  alter table public.pleziah_user_preferences add constraint pleziah_user_preferences_interested_in_allowed
  check(interested_in <@ array['Women','Men','Non-binary','Couples','Everyone']::text[]);
 end if;
end $$;

create table if not exists public.pleziah_direct_conversations (
 id uuid primary key default gen_random_uuid(),
 user_one uuid not null references auth.users(id) on delete cascade,
 user_two uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 last_message_at timestamptz not null default now(),
 constraint pleziah_direct_conversations_distinct check(user_one<>user_two),
 constraint pleziah_direct_conversations_pair_unique unique(user_one,user_two)
);
create index if not exists pleziah_direct_conversations_user_one_idx on public.pleziah_direct_conversations(user_one,last_message_at desc);
create index if not exists pleziah_direct_conversations_user_two_idx on public.pleziah_direct_conversations(user_two,last_message_at desc);

create table if not exists public.pleziah_direct_messages (
 id uuid primary key default gen_random_uuid(),
 conversation_id uuid not null references public.pleziah_direct_conversations(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 body text not null check(char_length(trim(body)) between 1 and 2000),
 created_at timestamptz not null default now(),
 read_at timestamptz
);
create index if not exists pleziah_direct_messages_conversation_idx on public.pleziah_direct_messages(conversation_id,created_at asc);
create index if not exists pleziah_direct_messages_unread_idx on public.pleziah_direct_messages(conversation_id,read_at) where read_at is null;

create table if not exists public.pleziah_member_likes (
 from_user_id uuid not null references auth.users(id) on delete cascade,
 to_user_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(from_user_id,to_user_id),
 constraint pleziah_member_likes_no_self check(from_user_id<>to_user_id)
);
create table if not exists public.pleziah_member_connections (
 id uuid primary key default gen_random_uuid(),
 user_one uuid not null references auth.users(id) on delete cascade,
 user_two uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 constraint pleziah_member_connections_distinct check(user_one<>user_two),
 constraint pleziah_member_connections_pair_unique unique(user_one,user_two)
);
create index if not exists pleziah_member_connections_user_one_idx on public.pleziah_member_connections(user_one,created_at desc);
create index if not exists pleziah_member_connections_user_two_idx on public.pleziah_member_connections(user_two,created_at desc);

create table if not exists public.pleziah_member_notifications (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 actor_user_id uuid references auth.users(id) on delete set null,
 kind text not null check(kind in ('spark_received','connection_made','message_received')),
 entity_id uuid,
 read_at timestamptz,
 created_at timestamptz not null default now()
);
create index if not exists pleziah_member_notifications_user_idx on public.pleziah_member_notifications(user_id,created_at desc);

create table if not exists public.pleziah_public_activity (
 id uuid primary key default gen_random_uuid(),
 message text not null check(char_length(message) between 1 and 180),
 created_at timestamptz not null default now()
);
create index if not exists pleziah_public_activity_created_idx on public.pleziah_public_activity(created_at desc);

alter table public.pleziah_member_profiles enable row level security;
alter table public.pleziah_direct_conversations enable row level security;
alter table public.pleziah_direct_messages enable row level security;
alter table public.pleziah_member_likes enable row level security;
alter table public.pleziah_member_connections enable row level security;
alter table public.pleziah_member_notifications enable row level security;
alter table public.pleziah_public_activity enable row level security;

drop policy if exists "Pleziah members can view discoverable profiles" on public.pleziah_member_profiles;
create policy "Pleziah members can view discoverable profiles" on public.pleziah_member_profiles for select to authenticated using(user_id=auth.uid() or is_discoverable=true);
drop policy if exists "Pleziah members create own profile" on public.pleziah_member_profiles;
create policy "Pleziah members create own profile" on public.pleziah_member_profiles for insert to authenticated with check(user_id=auth.uid());
drop policy if exists "Pleziah members update own profile" on public.pleziah_member_profiles;
create policy "Pleziah members update own profile" on public.pleziah_member_profiles for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());

drop policy if exists "Pleziah members read own direct conversations" on public.pleziah_direct_conversations;
create policy "Pleziah members read own direct conversations" on public.pleziah_direct_conversations for select to authenticated using(user_one=auth.uid() or user_two=auth.uid());
drop policy if exists "Pleziah members read messages in their conversations" on public.pleziah_direct_messages;
create policy "Pleziah members read messages in their conversations" on public.pleziah_direct_messages for select to authenticated using(exists(select 1 from public.pleziah_direct_conversations c where c.id=conversation_id and (c.user_one=auth.uid() or c.user_two=auth.uid())));
drop policy if exists "Pleziah members send messages in their conversations" on public.pleziah_direct_messages;
create policy "Pleziah members send messages in their conversations" on public.pleziah_direct_messages for insert to authenticated with check(sender_id=auth.uid() and exists(select 1 from public.pleziah_direct_conversations c where c.id=conversation_id and (c.user_one=auth.uid() or c.user_two=auth.uid())));
drop policy if exists "Pleziah members read own likes" on public.pleziah_member_likes;
create policy "Pleziah members read own likes" on public.pleziah_member_likes for select to authenticated using(from_user_id=auth.uid() or to_user_id=auth.uid());
drop policy if exists "Pleziah members read own connections" on public.pleziah_member_connections;
create policy "Pleziah members read own connections" on public.pleziah_member_connections for select to authenticated using(user_one=auth.uid() or user_two=auth.uid());
drop policy if exists "Pleziah members read own notifications" on public.pleziah_member_notifications;
create policy "Pleziah members read own notifications" on public.pleziah_member_notifications for select to authenticated using(user_id=auth.uid());
drop policy if exists "Pleziah members mark own notifications read" on public.pleziah_member_notifications;
create policy "Pleziah members mark own notifications read" on public.pleziah_member_notifications for update to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
drop policy if exists "Pleziah members read public connection activity" on public.pleziah_public_activity;
create policy "Pleziah members read public connection activity" on public.pleziah_public_activity for select to authenticated using(true);

grant select,insert,update on public.pleziah_member_profiles to authenticated;
grant select on public.pleziah_direct_conversations to authenticated;
grant select,insert on public.pleziah_direct_messages to authenticated;
grant select on public.pleziah_member_likes to authenticated;
grant select on public.pleziah_member_connections to authenticated;
grant select,update on public.pleziah_member_notifications to authenticated;
grant select on public.pleziah_public_activity to authenticated;

create or replace function public.pleziah_ensure_member_profile(p_display_name text default null)
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid();v_name text;v_email text;v_profile jsonb;
begin
 if v_uid is null then raise exception 'Sign in to continue.'; end if;
 select email,raw_user_meta_data->>'full_name' into v_email,v_name from auth.users where id=v_uid;
 v_name:=coalesce(nullif(trim(p_display_name),''),nullif(trim(v_name),''),nullif(split_part(coalesce(v_email,''),'@',1),''),'Pleziah Member');
 insert into public.pleziah_member_profiles(user_id,display_name) values(v_uid,left(v_name,70))
 on conflict(user_id) do update set updated_at=now();
 select to_jsonb(p) into v_profile from public.pleziah_member_profiles p where p.user_id=v_uid;
 return v_profile;
end; $$;

create or replace function public.pleziah_start_conversation(p_other_user_id uuid)
returns uuid language plpgsql security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid();v_one uuid;v_two uuid;v_id uuid;
begin
 if v_uid is null then raise exception 'Sign in to start a conversation.'; end if;
 if p_other_user_id is null or p_other_user_id=v_uid then raise exception 'Choose another member.'; end if;
 if not exists(select 1 from public.pleziah_member_profiles p where p.user_id=p_other_user_id and p.is_discoverable=true)
 and not exists(select 1 from public.pleziah_creators c where c.user_id=p_other_user_id and c.is_approved=true and c.is_published=true)
 then raise exception 'This member is not available for conversations.'; end if;
 insert into public.pleziah_member_profiles(user_id,display_name,avatar_url,bio)
 select c.user_id,c.display_name,c.avatar_url,coalesce(c.bio,'') from public.pleziah_creators c
 where c.user_id=p_other_user_id and c.is_approved=true and c.is_published=true on conflict(user_id) do nothing;
 v_one:=least(v_uid,p_other_user_id);v_two:=greatest(v_uid,p_other_user_id);
 insert into public.pleziah_direct_conversations(user_one,user_two) values(v_one,v_two)
 on conflict(user_one,user_two) do update set last_message_at=public.pleziah_direct_conversations.last_message_at returning id into v_id;
 return v_id;
end; $$;

create or replace function public.pleziah_mark_conversation_read(p_conversation_id uuid)
returns integer language plpgsql security definer set search_path=public,auth as $$
declare v_count integer;
begin
 if auth.uid() is null then raise exception 'Authentication required.'; end if;
 update public.pleziah_direct_messages m set read_at=now()
 where m.conversation_id=p_conversation_id and m.sender_id<>auth.uid() and m.read_at is null
 and exists(select 1 from public.pleziah_direct_conversations c where c.id=p_conversation_id and (c.user_one=auth.uid() or c.user_two=auth.uid()));
 get diagnostics v_count=row_count;return v_count;
end; $$;

create or replace function public.pleziah_after_direct_message()
returns trigger language plpgsql security definer set search_path=public,auth as $$
declare v_recipient uuid;
begin
 update public.pleziah_direct_conversations set last_message_at=new.created_at where id=new.conversation_id;
 select case when user_one=new.sender_id then user_two else user_one end into v_recipient from public.pleziah_direct_conversations where id=new.conversation_id;
 if v_recipient is not null then insert into public.pleziah_member_notifications(user_id,actor_user_id,kind,entity_id) values(v_recipient,new.sender_id,'message_received',new.conversation_id); end if;
 return new;
end; $$;
drop trigger if exists pleziah_after_direct_message_trigger on public.pleziah_direct_messages;
create trigger pleziah_after_direct_message_trigger after insert on public.pleziah_direct_messages for each row execute function public.pleziah_after_direct_message();

create or replace function public.pleziah_send_spark(p_target_user_id uuid)
returns jsonb language plpgsql security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid();v_one uuid;v_two uuid;v_connection_id uuid;v_from_name text;v_to_name text;v_share boolean:=false;
begin
 if v_uid is null then raise exception 'Sign in to connect.'; end if;
 if p_target_user_id is null or p_target_user_id=v_uid then raise exception 'Choose another member.'; end if;
 if not exists(select 1 from public.pleziah_member_profiles p where p.user_id=p_target_user_id and p.is_discoverable=true)
 and not exists(select 1 from public.pleziah_creators c where c.user_id=p_target_user_id and c.is_approved=true and c.is_published=true)
 then raise exception 'This member is not available.'; end if;
 insert into public.pleziah_member_profiles(user_id,display_name,avatar_url,bio)
 select c.user_id,c.display_name,c.avatar_url,coalesce(c.bio,'') from public.pleziah_creators c
 where c.user_id=p_target_user_id and c.is_approved=true and c.is_published=true on conflict(user_id) do nothing;
 insert into public.pleziah_member_likes(from_user_id,to_user_id) values(v_uid,p_target_user_id) on conflict do nothing;
 if exists(select 1 from public.pleziah_member_likes where from_user_id=p_target_user_id and to_user_id=v_uid) then
  v_one:=least(v_uid,p_target_user_id);v_two:=greatest(v_uid,p_target_user_id);
  insert into public.pleziah_member_connections(user_one,user_two) values(v_one,v_two)
  on conflict(user_one,user_two) do update set user_one=excluded.user_one returning id into v_connection_id;
  insert into public.pleziah_member_notifications(user_id,actor_user_id,kind,entity_id)
  values(v_uid,p_target_user_id,'connection_made',v_connection_id),(p_target_user_id,v_uid,'connection_made',v_connection_id);
  select display_name,share_connection_activity into v_from_name,v_share from public.pleziah_member_profiles where user_id=v_uid;
  select display_name,(share_connection_activity and v_share) into v_to_name,v_share from public.pleziah_member_profiles where user_id=p_target_user_id;
  if coalesce(v_share,false) then insert into public.pleziah_public_activity(message) values(left(v_from_name||' and '||v_to_name||' just made a connection.',180)); end if;
  return jsonb_build_object('connected',true,'connection_id',v_connection_id);
 end if;
 insert into public.pleziah_member_notifications(user_id,actor_user_id,kind) values(p_target_user_id,v_uid,'spark_received');
 return jsonb_build_object('connected',false,'spark_sent',true);
end; $$;

create or replace function public.pleziah_create_live_session(p_title text,p_description text default '')
returns uuid language plpgsql security definer set search_path=public,auth as $
declare v_uid uuid:=auth.uid();v_id uuid;v_host text;v_creator uuid;
begin
 if v_uid is null then raise exception 'Sign in to create a live room.'; end if;
 if char_length(trim(coalesce(p_title,''))) not between 3 and 90 then raise exception 'Room title must be between 3 and 90 characters.'; end if;
 if char_length(coalesce(p_description,''))>500 then raise exception 'Room description is too long.'; end if;
 select display_name into v_host from public.pleziah_member_profiles where user_id=v_uid;
 select id into v_creator from public.pleziah_creators where user_id=v_uid and is_approved and is_published limit 1;
 insert into public.pleziah_live_sessions(world,title,category,host_name,creator_id,starts_at,status,is_published,description)
 values('adult',trim(p_title),'community',coalesce(v_host,'Pleziah Member'),v_creator,now(),'draft',false,trim(coalesce(p_description,''))) returning id into v_id;
 return v_id;
end; $;

create or replace function public.pleziah_find_creator_matches(p_limit integer default 40)
returns table(creator_id uuid,user_id uuid,display_name text,username text,bio text,avatar_url text,content_categories text[],session_price numeric,media_pack_enabled boolean,media_pack_price numeric,availability_status text,match_score integer)
language plpgsql stable security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid();v_gender_choices text[]:='{}';v_interests text[]:='{}';v_gender text;
begin
 if v_uid is null then raise exception 'Sign in to find your matches.'; end if;
 select coalesce(interested_in,'{}'),coalesce(interests,'{}'),gender into v_gender_choices,v_interests,v_gender from public.pleziah_user_preferences where user_id=v_uid;
 v_gender_choices:=coalesce(v_gender_choices,'{}');v_interests:=coalesce(v_interests,'{}');
 return query
 select c.id,c.user_id,c.display_name,c.username,c.bio,c.avatar_url,coalesce(c.content_categories,'{}'),c.session_price,c.media_pack_enabled,c.media_pack_price,c.availability_status,
 (select count(*)::integer from unnest(coalesce(p.content_preferences,'{}')||coalesce(c.content_categories,'{}')) candidate(tag)
 where exists(select 1 from unnest(v_interests) chosen(tag) where lower(trim(chosen.tag))=lower(trim(candidate.tag)))) score
 from public.pleziah_creators c join public.pleziah_creator_private p on p.creator_id=c.id
 where c.is_approved and c.is_published
 and (cardinality(v_gender_choices)=0 or 'Everyone'=any(v_gender_choices) or ('Women'=any(v_gender_choices) and lower(trim(p.sex))='woman') or ('Men'=any(v_gender_choices) and lower(trim(p.sex))='man') or ('Non-binary'=any(v_gender_choices) and lower(trim(p.sex))='non-binary') or ('Couples'=any(v_gender_choices) and 'Couples'=any(coalesce(c.content_categories,'{}'))))
 and (p.preferred_sex is null or p.preferred_sex='' or lower(p.preferred_sex) in ('all adults','everyone','all') or (lower(p.preferred_sex)='women' and lower(coalesce(v_gender,''))='woman') or (lower(p.preferred_sex)='men' and lower(coalesce(v_gender,''))='man') or (lower(p.preferred_sex)='lgbtq+ audience' and lower(coalesce(v_gender,'')) in ('woman','man','non-binary')) or (lower(p.preferred_sex)='couples' and 'Couples'=any(v_gender_choices)))
 and (cardinality(v_interests)=0 or exists(select 1 from unnest(coalesce(p.content_preferences,'{}')||coalesce(c.content_categories,'{}')) candidate(tag) where exists(select 1 from unnest(v_interests) chosen(tag) where lower(trim(chosen.tag))=lower(trim(candidate.tag)))))
 order by score desc,(c.availability_status='live') desc,c.created_at desc limit greatest(1,least(coalesce(p_limit,40),100));
end; $$;

create or replace function public.pleziah_find_member_matches(p_limit integer default 40)
returns table(user_id uuid,display_name text,bio text,avatar_url text,match_score integer,is_creator boolean,availability_status text)
language plpgsql stable security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid();v_gender_choices text[]:='{}';v_interests text[]:='{}';v_gender text;
begin
 if v_uid is null then raise exception 'Sign in to discover people.'; end if;
 select coalesce(interested_in,'{}'),coalesce(interests,'{}'),gender into v_gender_choices,v_interests,v_gender from public.pleziah_user_preferences where user_id=v_uid;
 v_gender_choices:=coalesce(v_gender_choices,'{}');v_interests:=coalesce(v_interests,'{}');
 return query
 select mp.user_id,mp.display_name,mp.bio,mp.avatar_url,
 (select count(*)::integer from unnest(coalesce(target_pref.interests,creator_private.content_preferences,'{}')) t(tag)
 where exists(select 1 from unnest(v_interests) chosen(tag) where lower(trim(chosen.tag))=lower(trim(t.tag)))) score,
 (creator.id is not null),coalesce(creator.availability_status,'offline')
 from public.pleziah_member_profiles mp
 left join public.pleziah_user_preferences target_pref on target_pref.user_id=mp.user_id
 left join public.pleziah_creators creator on creator.user_id=mp.user_id and creator.is_approved and creator.is_published
 left join public.pleziah_creator_private creator_private on creator_private.creator_id=creator.id
 where mp.user_id<>v_uid and mp.is_discoverable
 and (cardinality(v_gender_choices)=0 or 'Everyone'=any(v_gender_choices) or ('Women'=any(v_gender_choices) and lower(coalesce(target_pref.gender,creator_private.sex,''))='woman') or ('Men'=any(v_gender_choices) and lower(coalesce(target_pref.gender,creator_private.sex,''))='man') or ('Non-binary'=any(v_gender_choices) and lower(coalesce(target_pref.gender,creator_private.sex,''))='non-binary') or ('Couples'=any(v_gender_choices) and creator.id is not null and 'Couples'=any(coalesce(creator.content_categories,'{}'))))
 and (cardinality(coalesce(target_pref.interested_in,'{}'))=0 or 'Everyone'=any(coalesce(target_pref.interested_in,'{}')) or (lower(coalesce(v_gender,''))='woman' and 'Women'=any(coalesce(target_pref.interested_in,'{}'))) or (lower(coalesce(v_gender,''))='man' and 'Men'=any(coalesce(target_pref.interested_in,'{}'))) or (lower(coalesce(v_gender,''))='non-binary' and 'Non-binary'=any(coalesce(target_pref.interested_in,'{}'))))
 and (cardinality(v_interests)=0 or cardinality(coalesce(target_pref.interests,creator_private.content_preferences,'{}'))=0 or exists(select 1 from unnest(coalesce(target_pref.interests,creator_private.content_preferences,'{}')) t(tag) where exists(select 1 from unnest(v_interests) chosen(tag) where lower(trim(chosen.tag))=lower(trim(t.tag)))))
 order by score desc,mp.updated_at desc limit greatest(1,least(coalesce(p_limit,40),100));
end; $$;

revoke all on function public.pleziah_ensure_member_profile(text) from public;
revoke all on function public.pleziah_create_live_session(text,text) from public;
revoke all on function public.pleziah_start_conversation(uuid) from public;
revoke all on function public.pleziah_mark_conversation_read(uuid) from public;
revoke all on function public.pleziah_send_spark(uuid) from public;
revoke all on function public.pleziah_find_creator_matches(integer) from public;
revoke all on function public.pleziah_find_member_matches(integer) from public;
grant execute on function public.pleziah_ensure_member_profile(text) to authenticated;
grant execute on function public.pleziah_create_live_session(text,text) to authenticated;
grant execute on function public.pleziah_start_conversation(uuid) to authenticated;
grant execute on function public.pleziah_mark_conversation_read(uuid) to authenticated;
grant execute on function public.pleziah_send_spark(uuid) to authenticated;
grant execute on function public.pleziah_find_creator_matches(integer) to authenticated;
grant execute on function public.pleziah_find_member_matches(integer) to authenticated;

insert into public.pleziah_member_profiles(user_id,display_name,avatar_url,bio)
select c.user_id,c.display_name,c.avatar_url,coalesce(c.bio,'') from public.pleziah_creators c
where c.is_approved and c.is_published on conflict(user_id) do nothing;

do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='pleziah_direct_messages') then alter publication supabase_realtime add table public.pleziah_direct_messages; end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='pleziah_member_notifications') then alter publication supabase_realtime add table public.pleziah_member_notifications; end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='pleziah_public_activity') then alter publication supabase_realtime add table public.pleziah_public_activity; end if;
end $$;

commit;