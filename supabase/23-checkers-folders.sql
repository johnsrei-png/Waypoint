-- Waypoint: (1) a "can check off" access level, (2) folders in the trip album

-- ── 1. Passengers who can tick plans off but not change them ──
alter table public.trip_members drop constraint if exists trip_members_role_check;
alter table public.trip_members add constraint trip_members_role_check check (role in ('viewer', 'checker', 'editor'));

create or replace function public.can_check_trip(t uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.can_edit_trip(t)
      or exists (select 1 from trip_members
                 where trip_id = t and role = 'checker'
                   and email = lower(coalesce(auth.jwt()->>'email','')));
$$;
grant execute on function public.can_check_trip(uuid) to authenticated;

drop policy if exists items_check on public.items;
create policy items_check on public.items for update to authenticated
  using (public.can_check_trip(trip_id)) with check (public.can_check_trip(trip_id));

-- someone who can only check off may change "done" and nothing else
create or replace function public.items_check_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.can_edit_trip(OLD.trip_id) and (to_jsonb(NEW) - 'done') is distinct from (to_jsonb(OLD) - 'done') then
    raise exception 'You can tick plans off, but not change them' using errcode = '42501';
  end if;
  return NEW;
end $$;
drop trigger if exists items_check_guard on public.items;
create trigger items_check_guard before update on public.items for each row execute function public.items_check_guard();

-- ── 2. Album folders ──
create table if not exists public.trip_photo_folders (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips(id) on delete cascade,
  name        text not null,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now()
);
create index if not exists trip_photo_folders_trip_idx on public.trip_photo_folders(trip_id);
alter table public.trip_photo_folders enable row level security;
drop policy if exists trip_photo_folders_all on public.trip_photo_folders;
create policy trip_photo_folders_all on public.trip_photo_folders for all to authenticated
  using (public.can_view_trip(trip_id)) with check (public.can_view_trip(trip_id));
grant select, insert, update, delete on public.trip_photo_folders to authenticated;

alter table public.trip_photos add column if not exists folder_id uuid references public.trip_photo_folders(id) on delete set null;

-- anyone on the trip may file any photo into a folder; only the person who took it may change anything else
drop policy if exists trip_photos_file on public.trip_photos;
create policy trip_photos_file on public.trip_photos for update to authenticated
  using (public.can_view_trip(trip_id)) with check (public.can_view_trip(trip_id));
create or replace function public.trip_photos_file_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and OLD.user_id is distinct from auth.uid() and (to_jsonb(NEW) - 'folder_id') is distinct from (to_jsonb(OLD) - 'folder_id') then
    raise exception 'You can move this photo into a folder, but only the person who took it can change it' using errcode = '42501';
  end if;
  return NEW;
end $$;
drop trigger if exists trip_photos_file_guard on public.trip_photos;
create trigger trip_photos_file_guard before update on public.trip_photos for each row execute function public.trip_photos_file_guard();

do $$ begin
  begin alter publication supabase_realtime add table public.trip_photo_folders; exception when duplicate_object then null; end;
end $$;
notify pgrst, 'reload schema';
