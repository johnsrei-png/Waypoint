-- Waypoint: ranked votes (everyone orders the options; points decide)
alter table public.trip_polls add column if not exists kind text not null default 'pick';
do $$ begin
  alter table public.trip_polls add constraint trip_polls_kind_check check (kind in ('pick', 'rank'));
exception when duplicate_object then null; end $$;
alter table public.trip_poll_votes add column if not exists rank smallint;   -- 1 = favourite; empty for pick-one votes
notify pgrst, 'reload schema';
