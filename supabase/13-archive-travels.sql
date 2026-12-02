-- Waypoint: archive trips, and countries you've marked as visited
alter table public.trips add column if not exists archived_at timestamptz;
alter table public.profiles add column if not exists visited text[] not null default '{}';
notify pgrst, 'reload schema';
