-- Waypoint: shared packing & to-do lists
create table if not exists public.trip_lists (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips(id) on delete cascade,
  list        text not null default 'packing',     -- 'packing' or 'todo'
  text        text not null,
  assignee    text,                                 -- an email, or null for everyone
  done        boolean not null default false,
  done_by     uuid,
  pos         double precision,
  created_at  timestamptz not null default now()
);
create index if not exists trip_lists_trip_idx on public.trip_lists(trip_id);
alter table public.trip_lists enable row level security;
drop policy if exists trip_lists_all on public.trip_lists;
-- everyone on the trip (view-only passengers too) can add and tick items
create policy trip_lists_all on public.trip_lists for all to authenticated
  using (public.can_view_trip(trip_id)) with check (public.can_view_trip(trip_id));
grant select, insert, update, delete on public.trip_lists to authenticated;
do $$ begin
  begin alter publication supabase_realtime add table public.trip_lists; exception when duplicate_object then null; end;
end $$;
