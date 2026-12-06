-- Waypoint: a picture (and link/description) on each vote option
alter table public.trip_poll_options add column if not exists photo_path text;

-- anyone on the trip can vote and add options, so anyone on the trip may upload an option's
-- picture too: only files named <trip id>/vote-… in the photos bucket
create or replace function public.vote_photo_ok(object_name text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare tid uuid;
begin
  if storage.filename(object_name) not like 'vote-%' then return false; end if;
  begin tid := ((storage.foldername(object_name))[1])::uuid; exception when others then return false; end;
  return public.can_view_trip(tid);
end $$;
grant execute on function public.vote_photo_ok(text) to authenticated;

drop policy if exists waypoint_vote_photos_insert on storage.objects;
drop policy if exists waypoint_vote_photos_delete on storage.objects;
drop policy if exists waypoint_vote_photos_select on storage.objects;
create policy waypoint_vote_photos_select on storage.objects for select to authenticated
  using (bucket_id = 'photos' and public.vote_photo_ok(name));
create policy waypoint_vote_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and public.vote_photo_ok(name));
create policy waypoint_vote_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and public.vote_photo_ok(name));

notify pgrst, 'reload schema';
