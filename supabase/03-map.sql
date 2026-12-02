-- Waypoint: map coordinates for plans
alter table public.items add column if not exists lat double precision;
alter table public.items add column if not exists lng double precision;
