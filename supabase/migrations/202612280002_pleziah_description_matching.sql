-- Add bio/description overlap to Pleziah member and creator matching.
-- Private preferences remain in pleziah_user_preferences and pleziah_creator_private.
create or replace function public.pleziah_find_creator_matches(p_limit integer default 40)
returns table(creator_id uuid,user_id uuid,display_name text,username text,bio text,avatar_url text,content_categories text[],session_price numeric,media_pack_enabled boolean,media_pack_price numeric,availability_status text,match_score integer)
language plpgsql stable security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid();v_gender_choices text[]:='{}';v_interests text[]:='{}';v_gender text;v_bio text;
begin
 if v_uid is null then raise exception 'Sign in to find your matches.'; end if;
 select coalesce(interested_in,'{}'),coalesce(interests,'{}'),gender into v_gender_choices,v_interests,v_gender from public.pleziah_user_preferences where user_id=v_uid;
 select bio into v_bio from public.pleziah_member_profiles where user_id=v_uid;
 v_gender_choices:=coalesce(v_gender_choices,'{}');v_interests:=coalesce(v_interests,'{}');
 return query
 select c.id,c.user_id,c.display_name,c.username,c.bio,c.avatar_url,coalesce(c.content_categories,'{}'),c.session_price,c.media_pack_enabled,c.media_pack_price,c.availability_status,
 ((select count(*)::integer from unnest(coalesce(p.content_preferences,'{}')||coalesce(c.content_categories,'{}')) candidate(tag) where exists(select 1 from unnest(v_interests) chosen(tag) where lower(trim(chosen.tag))=lower(trim(candidate.tag))))
 +(select count(*)::integer from regexp_split_to_table(lower(coalesce(c.bio,'')),'[^a-z0-9]+') as words(word) where length(words.word)>=4 and words.word=any(regexp_split_to_array(lower(coalesce(v_bio,'')),'[^a-z0-9]+')))) score
 from public.pleziah_creators c join public.pleziah_creator_private p on p.creator_id=c.id
 where c.is_approved and c.is_published
 and (cardinality(v_gender_choices)=0 or 'Everyone'=any(v_gender_choices) or ('Women'=any(v_gender_choices) and lower(trim(p.sex))='woman') or ('Men'=any(v_gender_choices) and lower(trim(p.sex))='man') or ('Non-binary'=any(v_gender_choices) and lower(trim(p.sex))='non-binary') or ('Couples'=any(v_gender_choices) and 'Couples'=any(coalesce(c.content_categories,'{}'))))
 and (p.preferred_sex is null or p.preferred_sex='' or lower(p.preferred_sex) in ('all adults','everyone','all') or (lower(p.preferred_sex)='women' and lower(coalesce(v_gender,''))='woman') or (lower(p.preferred_sex)='men' and lower(coalesce(v_gender,''))='man') or (lower(p.preferred_sex)='lgbtq+ audience' and lower(coalesce(v_gender,'')) in ('woman','man','non-binary')) or (lower(p.preferred_sex)='couples' and 'Couples'=any(v_gender_choices)))
 and (cardinality(v_interests)=0 or exists(select 1 from unnest(coalesce(p.content_preferences,'{}')||coalesce(c.content_categories,'{}')) candidate(tag) where exists(select 1 from unnest(v_interests) chosen(tag) where lower(trim(chosen.tag))=lower(trim(candidate.tag)))) or (nullif(trim(v_bio),'') is not null and lower(coalesce(c.bio,'')) like '%'||lower(trim(v_bio))||'%'))
 order by score desc,(c.availability_status='live') desc,c.created_at desc limit greatest(1,least(coalesce(p_limit,40),100));
end; $$;

create or replace function public.pleziah_find_member_matches(p_limit integer default 40)
returns table(user_id uuid,display_name text,bio text,avatar_url text,match_score integer,is_creator boolean,availability_status text)
language plpgsql stable security definer set search_path=public,auth as $$
declare v_uid uuid:=auth.uid();v_gender_choices text[]:='{}';v_interests text[]:='{}';v_gender text;v_bio text;
begin
 if v_uid is null then raise exception 'Sign in to discover people.'; end if;
 select coalesce(interested_in,'{}'),coalesce(interests,'{}'),gender into v_gender_choices,v_interests,v_gender from public.pleziah_user_preferences where user_id=v_uid;
 select bio into v_bio from public.pleziah_member_profiles where user_id=v_uid;
 v_gender_choices:=coalesce(v_gender_choices,'{}');v_interests:=coalesce(v_interests,'{}');
 return query
 select mp.user_id,mp.display_name,mp.bio,mp.avatar_url,
 ((select count(*)::integer from unnest(coalesce(target_pref.interests,creator_private.content_preferences,'{}')) t(tag) where exists(select 1 from unnest(v_interests) chosen(tag) where lower(trim(chosen.tag))=lower(trim(t.tag))))
 +(select count(*)::integer from regexp_split_to_table(lower(coalesce(mp.bio,'')),'[^a-z0-9]+') as words(word) where length(words.word)>=4 and words.word=any(regexp_split_to_array(lower(coalesce(v_bio,'')),'[^a-z0-9]+')))) score,
 (creator.id is not null),coalesce(creator.availability_status,'offline')
 from public.pleziah_member_profiles mp
 left join public.pleziah_user_preferences target_pref on target_pref.user_id=mp.user_id
 left join public.pleziah_creators creator on creator.user_id=mp.user_id and creator.is_approved and creator.is_published
 left join public.pleziah_creator_private creator_private on creator_private.creator_id=creator.id
 where mp.user_id<>v_uid and mp.is_discoverable
 and (cardinality(v_gender_choices)=0 or 'Everyone'=any(v_gender_choices) or ('Women'=any(v_gender_choices) and lower(coalesce(target_pref.gender,creator_private.sex,''))='woman') or ('Men'=any(v_gender_choices) and lower(coalesce(target_pref.gender,creator_private.sex,''))='man') or ('Non-binary'=any(v_gender_choices) and lower(coalesce(target_pref.gender,creator_private.sex,''))='non-binary') or ('Couples'=any(v_gender_choices) and creator.id is not null and 'Couples'=any(coalesce(creator.content_categories,'{}'))))
 and (cardinality(coalesce(target_pref.interested_in,'{}'))=0 or 'Everyone'=any(coalesce(target_pref.interested_in,'{}')) or (lower(coalesce(v_gender,''))='woman' and 'Women'=any(coalesce(target_pref.interested_in,'{}'))) or (lower(coalesce(v_gender,''))='man' and 'Men'=any(coalesce(target_pref.interested_in,'{}'))) or (lower(coalesce(v_gender,''))='non-binary' and 'Non-binary'=any(coalesce(target_pref.interested_in,'{}'))))
 and (cardinality(v_interests)=0 or cardinality(coalesce(target_pref.interests,creator_private.content_preferences,'{}'))=0 or exists(select 1 from unnest(coalesce(target_pref.interests,creator_private.content_preferences,'{}')) t(tag) where exists(select 1 from unnest(v_interests) chosen(tag) where lower(trim(chosen.tag))=lower(trim(t.tag)))) or (nullif(trim(v_bio),'') is not null and lower(coalesce(mp.bio,'')) like '%'||lower(trim(v_bio))||'%'))
 order by score desc,mp.updated_at desc limit greatest(1,least(coalesce(p_limit,40),100));
end; $$;