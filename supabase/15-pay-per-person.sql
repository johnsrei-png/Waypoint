alter table public.items add column if not exists pay_pp numeric;
notify pgrst, 'reload schema';
