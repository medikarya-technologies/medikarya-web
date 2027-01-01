-- create_app_users.sql
-- Run once in the Supabase SQL editor of the MAIN site's project (srsqsl...), not the studio's.
--
-- Who has signed in to the phone app (app/api/app/me): one row per account, with when they first and last opened
-- the app signed in, and the app's version and platform. The email is copied from user_profiles when the row is
-- written, so a list of app users can be pulled without a join. Nothing from a case is stored here.
--
-- Until this table exists, the app still works: recording a visit just fails quietly.

create table if not exists public.app_users (
    clerk_user_id text primary key,
    email text,
    platform text,
    app_version text,
    first_seen_at timestamptz not null default now(),
    last_seen_at timestamptz not null default now()
);

create index if not exists app_users_last_seen_idx on public.app_users (last_seen_at);

-- Like the other tables: RLS on with no policies, so only the server's secret key (which bypasses RLS) can use it.
alter table public.app_users enable row level security;

-- Check: table exists, empty, RLS on.
select count(*) from public.app_users;
select relrowsecurity from pg_class where relname = 'app_users';

-- Later, app users with no active paid subscription, newest first (free plan time from passes and rewards,
-- plan_grants, is not checked here):
-- select a.email, a.first_seen_at, a.last_seen_at
-- from public.app_users a
-- where a.email is not null
--   and not exists (select 1 from public.subscriptions s where s.clerk_user_id = a.clerk_user_id and s.status = 'active')
-- order by a.last_seen_at desc;
