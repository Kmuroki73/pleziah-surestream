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
