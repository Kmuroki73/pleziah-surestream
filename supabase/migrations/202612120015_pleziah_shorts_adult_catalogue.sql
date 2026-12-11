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
