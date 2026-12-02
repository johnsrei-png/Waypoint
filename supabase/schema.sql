-- Waypoint database setup
-- Run this once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- Safe to re-run: it drops and recreates the policies and functions.

create extension if not exists pgcrypto;

-- ── Tables ─────────────────────────────────────────────────────────────

create table if not exists public.trips (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null,
  place       text,
  start_date  date not null,
  end_date    date not null,
  cur         text default '£',
  created_at  timestamptz not null default now()
);

-- People a trip is shared with, by email. role: 'viewer' or 'editor'.
create table if not exists public.trip_members (
  trip_id     uuid not null references public.trips(id) on delete cascade,
  email       text not null check (email = lower(email)),
  role        text not null default 'viewer' check (role in ('viewer','editor')),
  added_at    timestamptz not null default now(),
  primary key (trip_id, email)
);

create table if not exists public.items (
  id          uuid primary key default gen_random_uuid(),
  trip_id     uuid not null references public.trips(id) on delete cascade,
  type        text not null default 'activity',
  title       text not null,
  day         date,            -- null = on the Ideas list
  start_time  text,            -- 'HH:MM'
  end_time    text,            -- 'HH:MM'
  place       text,
  conf        text,
  cost        numeric,
  link        text,
  notes       text,
  done        boolean not null default false,
  created_at  timestamptz not null default now()
);

-- Added Dec 2026: day titles and manual order within a day
alter table public.trips add column if not exists day_titles jsonb not null default '{}'::jsonb;
alter table public.items add column if not exists pos double precision;

create index if not exists items_trip_idx on public.items(trip_id);
create index if not exists members_email_idx on public.trip_members(email);

-- ── Access helpers ────────────────────────────────────────────────────
-- security definer so policies can check membership without recursion.

create or replace function public.can_view_trip(t uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from trips where id = t and owner = auth.uid())
      or exists (select 1 from trip_members
                 where trip_id = t and email = lower(coalesce(auth.jwt()->>'email','')));
$$;

create or replace function public.can_edit_trip(t uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from trips where id = t and owner = auth.uid())
      or exists (select 1 from trip_members
                 where trip_id = t and role = 'editor'
                   and email = lower(coalesce(auth.jwt()->>'email','')));
$$;

create or replace function public.is_trip_owner(t uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from trips where id = t and owner = auth.uid());
$$;

-- ── Row level security ────────────────────────────────────────────────

alter table public.trips        enable row level security;
alter table public.trip_members enable row level security;
alter table public.items        enable row level security;

drop policy if exists trips_select on public.trips;
drop policy if exists trips_insert on public.trips;
drop policy if exists trips_update on public.trips;
drop policy if exists trips_delete on public.trips;
create policy trips_select on public.trips for select to authenticated using (public.can_view_trip(id));
create policy trips_insert on public.trips for insert to authenticated with check (owner = auth.uid());
create policy trips_update on public.trips for update to authenticated using (public.can_edit_trip(id)) with check (public.can_edit_trip(id));
create policy trips_delete on public.trips for delete to authenticated using (owner = auth.uid());

drop policy if exists members_select on public.trip_members;
drop policy if exists members_write  on public.trip_members;
create policy members_select on public.trip_members for select to authenticated using (public.can_view_trip(trip_id));
create policy members_write  on public.trip_members for all    to authenticated using (public.is_trip_owner(trip_id)) with check (public.is_trip_owner(trip_id));

drop policy if exists items_select on public.items;
drop policy if exists items_write  on public.items;
create policy items_select on public.items for select to authenticated using (public.can_view_trip(trip_id));
create policy items_write  on public.items for all    to authenticated using (public.can_edit_trip(trip_id)) with check (public.can_edit_trip(trip_id));

-- ── Table access for signed-in users ─────────────────────────────────
-- Newer Supabase projects don't grant this automatically. RLS above still
-- limits each person to their own and shared trips.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.trips, public.items, public.trip_members to authenticated;
grant execute on function public.can_view_trip(uuid), public.can_edit_trip(uuid), public.is_trip_owner(uuid) to authenticated;

-- ── Live sync ─────────────────────────────────────────────────────────

do $$
begin
  begin alter publication supabase_realtime add table public.trips;        exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.items;        exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.trip_members; exception when duplicate_object then null; end;
end $$;
