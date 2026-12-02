-- Waypoint: shared trip photo album (everyone on a trip can add photos)
-- Run once in Supabase → SQL Editor. Safe to re-run.

create table if not exists public.trip_photos (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips(id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  path        text not null,
  thumb       text,
  caption     text,
  taken_at    timestamptz,
  day         date,
  created_at  timestamptz not null default now()
);
create index if not exists trip_photos_trip_idx on public.trip_photos(trip_id);

alter table public.trip_photos enable row level security;
drop policy if exists trip_photos_select on public.trip_photos;
drop policy if exists trip_photos_insert on public.trip_photos;
drop policy if exists trip_photos_update on public.trip_photos;
drop policy if exists trip_photos_delete on public.trip_photos;
-- everyone on the trip sees and adds photos; you edit your own captions; you (or the organizer) delete
create policy trip_photos_select on public.trip_photos for select to authenticated using (public.can_view_trip(trip_id));
create policy trip_photos_insert on public.trip_photos for insert to authenticated with check (user_id = auth.uid() and public.can_view_trip(trip_id));
create policy trip_photos_update on public.trip_photos for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy trip_photos_delete on public.trip_photos for delete to authenticated using (user_id = auth.uid() or public.is_trip_owner(trip_id));
grant select, insert, update, delete on public.trip_photos to authenticated;

do $$ begin
  begin alter publication supabase_realtime add table public.trip_photos; exception when duplicate_object then null; end;
end $$;

-- Private bucket: <trip id>/<user id>/<photo>.jpg
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('album', 'album', false, 15728640, array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do update set public = false;

create or replace function public.album_can_upload(object_name text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare tid uuid; parts text[];
begin
  parts := storage.foldername(object_name);
  begin tid := parts[1]::uuid; exception when others then return false; end;
  return parts[2] = auth.uid()::text and public.can_view_trip(tid);
end $$;
create or replace function public.album_can_delete(object_name text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare tid uuid; parts text[];
begin
  parts := storage.foldername(object_name);
  begin tid := parts[1]::uuid; exception when others then return false; end;
  return parts[2] = auth.uid()::text or public.is_trip_owner(tid);
end $$;
grant execute on function public.album_can_upload(text), public.album_can_delete(text) to authenticated;

drop policy if exists waypoint_album_select on storage.objects;
drop policy if exists waypoint_album_insert on storage.objects;
drop policy if exists waypoint_album_delete on storage.objects;
create policy waypoint_album_select on storage.objects for select to authenticated
  using (bucket_id = 'album' and public.ticket_trip_viewable(name));
create policy waypoint_album_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'album' and public.album_can_upload(name));
create policy waypoint_album_delete on storage.objects for delete to authenticated
  using (bucket_id = 'album' and public.album_can_delete(name));
