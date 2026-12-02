-- Waypoint: where you're staying (per trip)
alter table public.trips add column if not exists lodging jsonb;
notify pgrst, 'reload schema';
