alter table public.items add column if not exists pay text check (pay in ('due','pass','paid'));
alter table public.trips add column if not exists pass_name text;
notify pgrst, 'reload schema';
