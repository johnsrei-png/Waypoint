-- Waypoint: travel documents (passports, visas, insurance, ESTA/ETA, etc.)
-- Files live in a private "docs" bucket at <trip id>/<document id>/<file>, reachable only through
-- short-lived signed links. A document is either shared with everyone on the trip or private
-- to the person who uploaded it.
create table if not exists public.trip_docs (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips(id) on delete cascade,
  owner       uuid not null default auth.uid(),
  title       text not null,
  kind        text not null default 'other',
  person      text,                         -- whose document it is ("Molly"), if not the uploader's
  expires     date,
  notes       text,
  private     boolean not null default false,
  files       jsonb not null default '[]',  -- [{path, name, type, size}]
  created_at  timestamptz not null default now()
);
create index if not exists trip_docs_trip_idx on public.trip_docs(trip_id);
alter table public.trip_docs enable row level security;

drop policy if exists trip_docs_read on public.trip_docs;
create policy trip_docs_read on public.trip_docs for select to authenticated
  using (owner = auth.uid() or (not private and public.can_view_trip(trip_id)));
drop policy if exists trip_docs_add on public.trip_docs;
create policy trip_docs_add on public.trip_docs for insert to authenticated
  with check (owner = auth.uid() and public.can_view_trip(trip_id));
drop policy if exists trip_docs_change on public.trip_docs;
create policy trip_docs_change on public.trip_docs for update to authenticated
  using (owner = auth.uid()) with check (owner = auth.uid());
drop policy if exists trip_docs_remove on public.trip_docs;
create policy trip_docs_remove on public.trip_docs for delete to authenticated
  using (owner = auth.uid());
grant select, insert, update, delete on public.trip_docs to authenticated;
do $$ begin
  begin alter publication supabase_realtime add table public.trip_docs; exception when duplicate_object then null; end;
end $$;

-- private bucket
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('docs', 'docs', false, 20971520, array['image/jpeg','image/png','image/webp','image/heic','image/gif','application/pdf'])
on conflict (id) do nothing;

-- who may touch a file: look up its document from the path
create or replace function public.doc_file_ok(object_name text, writing boolean)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare did uuid; d public.trip_docs;
begin
  begin did := ((storage.foldername(object_name))[2])::uuid; exception when others then return false; end;
  select * into d from public.trip_docs where id = did;
  if not found or (storage.foldername(object_name))[1] <> d.trip_id::text then return false; end if;
  if d.owner = auth.uid() then return true; end if;
  return not writing and not d.private and public.can_view_trip(d.trip_id);
end $$;
grant execute on function public.doc_file_ok(text, boolean) to authenticated;

drop policy if exists waypoint_docs_select on storage.objects;
drop policy if exists waypoint_docs_insert on storage.objects;
drop policy if exists waypoint_docs_delete on storage.objects;
create policy waypoint_docs_select on storage.objects for select to authenticated
  using (bucket_id = 'docs' and public.doc_file_ok(name, false));
create policy waypoint_docs_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'docs' and public.doc_file_ok(name, true));
create policy waypoint_docs_delete on storage.objects for delete to authenticated
  using (bucket_id = 'docs' and public.doc_file_ok(name, true));

notify pgrst, 'reload schema';
