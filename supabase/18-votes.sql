-- Waypoint: group votes (e.g. "Where should we go for a day trip?")
create table if not exists public.trip_polls (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips(id) on delete cascade,
  question    text not null,
  multi       boolean not null default false,       -- allow more than one choice per person
  closed      boolean not null default false,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now()
);
create table if not exists public.trip_poll_options (
  id          uuid primary key default gen_random_uuid(),
  poll_id     uuid not null references public.trip_polls(id) on delete cascade,
  trip_id     uuid not null references public.trips(id) on delete cascade,
  label       text not null,
  note        text,
  link        text,
  added_by    uuid default auth.uid(),
  created_at  timestamptz not null default now()
);
create table if not exists public.trip_poll_votes (
  option_id   uuid not null references public.trip_poll_options(id) on delete cascade,
  poll_id     uuid not null references public.trip_polls(id) on delete cascade,
  trip_id     uuid not null references public.trips(id) on delete cascade,
  user_id     uuid not null default auth.uid(),
  created_at  timestamptz not null default now(),
  primary key (option_id, user_id)
);
create index if not exists trip_polls_trip_idx on public.trip_polls(trip_id);
create index if not exists trip_poll_options_poll_idx on public.trip_poll_options(poll_id);
create index if not exists trip_poll_votes_poll_idx on public.trip_poll_votes(poll_id);

alter table public.trip_polls enable row level security;
alter table public.trip_poll_options enable row level security;
alter table public.trip_poll_votes enable row level security;

-- everyone on the trip (view-only passengers too) can start a vote and add options
drop policy if exists trip_polls_all on public.trip_polls;
create policy trip_polls_all on public.trip_polls for all to authenticated
  using (public.can_view_trip(trip_id)) with check (public.can_view_trip(trip_id));
drop policy if exists trip_poll_options_all on public.trip_poll_options;
create policy trip_poll_options_all on public.trip_poll_options for all to authenticated
  using (public.can_view_trip(trip_id)) with check (public.can_view_trip(trip_id));
-- everyone on the trip sees the votes; you can only cast or take back your own
drop policy if exists trip_poll_votes_read on public.trip_poll_votes;
create policy trip_poll_votes_read on public.trip_poll_votes for select to authenticated
  using (public.can_view_trip(trip_id));
drop policy if exists trip_poll_votes_add on public.trip_poll_votes;
create policy trip_poll_votes_add on public.trip_poll_votes for insert to authenticated
  with check (user_id = auth.uid() and public.can_view_trip(trip_id));
drop policy if exists trip_poll_votes_remove on public.trip_poll_votes;
create policy trip_poll_votes_remove on public.trip_poll_votes for delete to authenticated
  using (user_id = auth.uid());

grant select, insert, update, delete on public.trip_polls, public.trip_poll_options to authenticated;
grant select, insert, delete on public.trip_poll_votes to authenticated;
do $$ begin
  begin alter publication supabase_realtime add table public.trip_polls; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.trip_poll_options; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.trip_poll_votes; exception when duplicate_object then null; end;
end $$;
notify pgrst, 'reload schema';
