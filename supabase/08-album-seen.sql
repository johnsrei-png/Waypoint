-- Waypoint: remember when each person last looked at each trip's album (for "new photos" badges)
create table if not exists public.album_seen (
  user_id  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  trip_id  uuid not null references public.trips(id) on delete cascade,
  seen_at  timestamptz not null,
  primary key (user_id, trip_id)
);
alter table public.album_seen enable row level security;
drop policy if exists album_seen_own on public.album_seen;
create policy album_seen_own on public.album_seen for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.album_seen to authenticated;
