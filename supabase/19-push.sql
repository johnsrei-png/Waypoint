-- Waypoint: phone notifications (web push) for new votes, closed votes and new photos.
-- Nothing to paste: a random secret is made here and kept in the private push_config table,
-- which only the database trigger and the Edge Function (service role) can read.

-- each phone or browser that turned notifications on
create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid(),
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  ua          text,
  created_at  timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists push_subs_own on public.push_subscriptions;
create policy push_subs_own on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- private settings: webhook secret (made here) and the notification key pair (made by the function)
create table if not exists public.push_config (key text primary key, value text not null);
alter table public.push_config enable row level security;          -- no policies: app users can't read it
revoke all on public.push_config from anon, authenticated;
create extension if not exists pgcrypto with schema extensions;
insert into public.push_config (key, value) values ('webhook_secret', encode(extensions.gen_random_bytes(24), 'hex'))
  on conflict (key) do nothing;

-- when a batch of photos last sent a notification (used by the function only)
create table if not exists public.push_log (key text primary key, sent_at timestamptz not null);
alter table public.push_log enable row level security;

-- who closed a vote, so they aren't notified about their own action
alter table public.trip_polls add column if not exists closed_by uuid;

-- call the Edge Function from the database
create extension if not exists pg_net with schema extensions;
create or replace function public.waypoint_notify() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare secret text;
begin
  select value into secret from public.push_config where key = 'webhook_secret';
  perform net.http_post(
    url := 'https://nkrdezaxxxycdklroeop.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-waypoint-secret', secret),
    body := jsonb_build_object('table', TG_TABLE_NAME, 'type', TG_OP, 'record', to_jsonb(NEW),
                               'old_record', case when TG_OP = 'UPDATE' then to_jsonb(OLD) end),
    timeout_milliseconds := 5000);
  return NEW;
exception when others then
  return NEW;   -- a notification problem must never stop a photo or vote from saving
end $$;
revoke all on function public.waypoint_notify() from public, anon, authenticated;

drop trigger if exists waypoint_notify_poll_new on public.trip_polls;
create trigger waypoint_notify_poll_new after insert on public.trip_polls
  for each row execute function public.waypoint_notify();
drop trigger if exists waypoint_notify_poll_closed on public.trip_polls;
create trigger waypoint_notify_poll_closed after update of closed on public.trip_polls
  for each row when (NEW.closed and not OLD.closed) execute function public.waypoint_notify();
drop trigger if exists waypoint_notify_photo on public.trip_photos;
create trigger waypoint_notify_photo after insert on public.trip_photos
  for each row execute function public.waypoint_notify();

notify pgrst, 'reload schema';

-- this project doesn't give the admin (service_role) role table access by default, so grant
-- just what the notify function needs
grant select on public.trips, public.trip_members, public.profiles, public.trip_photos,
                public.trip_polls, public.trip_poll_options, public.trip_poll_votes to service_role;
grant select, insert, update, delete on public.push_config, public.push_log, public.push_subscriptions to service_role;
