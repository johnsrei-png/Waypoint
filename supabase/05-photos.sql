-- Waypoint: photos on plans (Supabase Storage)
-- Run once in Supabase → SQL Editor. Safe to re-run.

alter table public.items add column if not exists photo_path text;

-- Public bucket: files are served by URL; paths include random ids so they can't be guessed.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 10485760, array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do update set public = true;

-- Only people who can edit a trip can add, replace or delete its photos.
-- Files live at <trip id>/<plan id>-<random>.jpg
create or replace function public.photo_trip_editable(object_name text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare tid uuid;
begin
  begin tid := ((storage.foldername(object_name))[1])::uuid; exception when others then return false; end;
  return public.can_edit_trip(tid);
end $$;
grant execute on function public.photo_trip_editable(text) to authenticated;

drop policy if exists waypoint_photos_insert on storage.objects;
drop policy if exists waypoint_photos_update on storage.objects;
drop policy if exists waypoint_photos_delete on storage.objects;
drop policy if exists waypoint_photos_select on storage.objects;
create policy waypoint_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.photo_trip_editable(name));
create policy waypoint_photos_update on storage.objects for update to authenticated
  using (bucket_id = 'photos' and public.photo_trip_editable(name));
create policy waypoint_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and public.photo_trip_editable(name));
create policy waypoint_photos_select on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.photo_trip_editable(name));
