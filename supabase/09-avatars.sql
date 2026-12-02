-- Waypoint: profile pictures
alter table public.profiles add column if not exists avatar_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true;

-- each person can only add, replace or remove pictures in their own folder (<user id>/...)
drop policy if exists waypoint_avatars_insert on storage.objects;
drop policy if exists waypoint_avatars_update on storage.objects;
drop policy if exists waypoint_avatars_delete on storage.objects;
drop policy if exists waypoint_avatars_select on storage.objects;
create policy waypoint_avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy waypoint_avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy waypoint_avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy waypoint_avatars_select on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
