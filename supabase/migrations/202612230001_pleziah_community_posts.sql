-- Pleziah community posts: text, image, or video with review before public release.
create table if not exists public.pleziah_posts (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 post_type text not null check(post_type in ('text','image','video')),
 body text not null default '' check(char_length(body)<=2000),
 media_url text,
 publication_status text not null default 'pending_review' check(publication_status in ('pending_review','published','rejected')),
 created_at timestamptz not null default now(),
 check ((post_type='text' and media_url is null and char_length(trim(body))>0) or
        (post_type in ('image','video') and media_url is not null))
);
alter table public.pleziah_posts enable row level security;
grant select,insert on public.pleziah_posts to authenticated;
drop policy if exists "Public can view published Pleziah posts" on public.pleziah_posts;
create policy "Public can view published Pleziah posts" on public.pleziah_posts for select to authenticated using(publication_status='published' or auth.uid()=user_id);
drop policy if exists "Members submit own Pleziah posts for review" on public.pleziah_posts;
create policy "Members submit own Pleziah posts for review" on public.pleziah_posts for insert to authenticated with check(auth.uid()=user_id and publication_status='pending_review');
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('pleziah-posts','pleziah-posts',false,104857600,array['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime'])
on conflict(id) do update set file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Members read approved Pleziah post files" on storage.objects;
create policy "Members read approved Pleziah post files" on storage.objects for select to authenticated using(bucket_id='pleziah-posts' and ((storage.foldername(name))[1]=(select auth.uid())::text or exists(select 1 from public.pleziah_posts p where p.media_url=name and p.publication_status='published')));
drop policy if exists "Members upload own Pleziah post files" on storage.objects;
create policy "Members upload own Pleziah post files" on storage.objects for insert to authenticated with check(bucket_id='pleziah-posts' and (storage.foldername(name))[1]=(select auth.uid())::text);
