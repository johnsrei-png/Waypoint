-- Waypoint: passenger accounts with names
-- Run once in Supabase → SQL Editor. Safe to re-run.

create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null,
  email       text,
  created_at  timestamptz not null default now()
);

-- You can see your own profile and the profiles of everyone on a trip you can see.
create or replace function public.can_see_profile(p uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select p = auth.uid() or exists (
    select 1 from trips t
    where public.can_view_trip(t.id)
      and (t.owner = p
           or exists (select 1 from trip_members m
                      where m.trip_id = t.id
                        and m.email = (select lower(email) from auth.users where id = p)))
  );
$$;

alter table public.profiles enable row level security;
drop policy if exists profiles_select on public.profiles;
drop policy if exists profiles_insert on public.profiles;
drop policy if exists profiles_update on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (public.can_see_profile(id));
create policy profiles_insert on public.profiles for insert to authenticated with check (id = auth.uid());
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

grant select, insert, update on public.profiles to authenticated;
grant execute on function public.can_see_profile(uuid) to authenticated;

-- New sign-ups get a profile from the name they entered.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(new.raw_user_meta_data->>'full_name', '') <> '' then
    insert into public.profiles (id, full_name, email)
    values (new.id, new.raw_user_meta_data->>'full_name', lower(new.email))
    on conflict (id) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

do $$ begin
  begin alter publication supabase_realtime add table public.profiles; exception when duplicate_object then null; end;
end $$;
