alter table public.items drop constraint if exists items_pay_check;
alter table public.items add constraint items_pay_check check (pay in ('due','pass','paid','free'));
notify pgrst, 'reload schema';
