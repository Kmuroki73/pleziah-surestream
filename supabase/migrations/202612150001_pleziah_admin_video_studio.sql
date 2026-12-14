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
