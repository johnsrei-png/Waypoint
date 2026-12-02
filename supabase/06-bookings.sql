-- Waypoint: bookings with ticket / QR code files
-- Run once in Supabase → SQL Editor. Safe to re-run.

create table if not exists public.bookings (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips(id) on delete cascade,
  item_id     uuid references public.items(id) on delete set null,
  kind        text not null default 'ticket',
  title       text not null,
  day         date,
  time        text,
  conf        text,
  notes       text,
  files       jsonb not null default '[]'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists bookings_trip_idx on public.bookings(trip_id);

alter table public.bookings enable row level security;
drop policy if exists bookings_select on public.bookings;
drop policy if exists bookings_write on public.bookings;
create policy bookings_select on public.bookings for select to authenticated using (public.can_view_trip(trip_id));
create policy bookings_write on public.bookings for all to authenticated using (public.can_edit_trip(trip_id)) with check (public.can_edit_trip(trip_id));
grant select, insert, update, delete on public.bookings to authenticated;

do $$ begin
  begin alter publication supabase_realtime add table public.bookings; exception when duplicate_object then null; end;
end $$;

-- Private bucket: tickets are only reachable through short-lived signed links.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tickets', 'tickets', false, 20971520, array['image/jpeg','image/png','image/webp','image/heic','image/gif','application/pdf'])
on conflict (id) do update set public = false;

create or replace function public.ticket_trip_viewable(object_name text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare tid uuid;
begin
  begin tid := ((storage.foldername(object_name))[1])::uuid; exception when others then return false; end;
  return public.can_view_trip(tid);
end $$;
grant execute on function public.ticket_trip_viewable(text) to authenticated;

drop policy if exists waypoint_tickets_select on storage.objects;
drop policy if exists waypoint_tickets_insert on storage.objects;
drop policy if exists waypoint_tickets_update on storage.objects;
drop policy if exists waypoint_tickets_delete on storage.objects;
create policy waypoint_tickets_select on storage.objects for select to authenticated
  using (bucket_id = 'tickets' and public.ticket_trip_viewable(name));
create policy waypoint_tickets_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'tickets' and public.photo_trip_editable(name));
create policy waypoint_tickets_update on storage.objects for update to authenticated
  using (bucket_id = 'tickets' and public.photo_trip_editable(name));
create policy waypoint_tickets_delete on storage.objects for delete to authenticated
  using (bucket_id = 'tickets' and public.photo_trip_editable(name));
