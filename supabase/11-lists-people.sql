-- Waypoint: lists for selected people, private items, and per-person packing ticks
alter table public.trip_lists add column if not exists assignees text[] not null default '{}';
alter table public.trip_lists add column if not exists private boolean not null default false;
alter table public.trip_lists add column if not exists created_by uuid default auth.uid();
update public.trip_lists set assignees = array[assignee] where assignee is not null and assignees = '{}';

-- private items are only visible to the person who added them
drop policy if exists trip_lists_all on public.trip_lists;
drop policy if exists trip_lists_select on public.trip_lists;
drop policy if exists trip_lists_insert on public.trip_lists;
drop policy if exists trip_lists_update on public.trip_lists;
drop policy if exists trip_lists_delete on public.trip_lists;
create policy trip_lists_select on public.trip_lists for select to authenticated
  using (public.can_view_trip(trip_id) and (not private or created_by = auth.uid()));
create policy trip_lists_insert on public.trip_lists for insert to authenticated
  with check (public.can_view_trip(trip_id) and created_by = auth.uid());
create policy trip_lists_update on public.trip_lists for update to authenticated
  using (public.can_view_trip(trip_id) and (not private or created_by = auth.uid()))
  with check (public.can_view_trip(trip_id) and (not private or created_by = auth.uid()));
create policy trip_lists_delete on public.trip_lists for delete to authenticated
  using (public.can_view_trip(trip_id) and (not private or created_by = auth.uid()));

-- one row per person who has packed an item (so two people ticking at once never clash)
create table if not exists public.trip_list_checks (
  item_id     uuid not null references public.trip_lists(id) on delete cascade,
  email       text not null,
  checked_at  timestamptz not null default now(),
  primary key (item_id, email)
);
alter table public.trip_list_checks enable row level security;
drop policy if exists trip_list_checks_select on public.trip_list_checks;
drop policy if exists trip_list_checks_write on public.trip_list_checks;
create policy trip_list_checks_select on public.trip_list_checks for select to authenticated
  using (exists (select 1 from public.trip_lists l where l.id = item_id));
-- you tick (and untick) your own items
create policy trip_list_checks_write on public.trip_list_checks for all to authenticated
  using (email = lower(coalesce(auth.jwt()->>'email','')))
  with check (email = lower(coalesce(auth.jwt()->>'email','')) and exists (select 1 from public.trip_lists l where l.id = item_id));
grant select, insert, update, delete on public.trip_list_checks to authenticated;
do $$ begin
  begin alter publication supabase_realtime add table public.trip_list_checks; exception when duplicate_object then null; end;
end $$;
