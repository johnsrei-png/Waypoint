-- Waypoint: per-trip event type labels, colours and symbols
alter table public.trips add column if not exists type_styles jsonb not null default '{}'::jsonb;
