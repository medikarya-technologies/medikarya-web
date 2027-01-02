-- add_support_requests.sql
-- Run once in the Supabase SQL editor of the main project.
--
-- Where "Help and support" goes, from the website (/support) and the phone app. A student picks what it is about and
-- writes to us; a signed-in student's request carries their account id and email, anyone else types an email to reply
-- to. Each new request is also emailed to contact@medikarya.in. Only the server (the service key) writes to this table
-- and reads it: row level security is on and there is no policy, so nobody else can.
--
-- Until this has been run, sending a request fails politely and the form offers an email instead.

create table if not exists public.support_requests (
    id           bigint generated always as identity primary key,
    created_at   timestamptz not null default now(),
    user_id      text,                                 -- the signed-in student's Clerk id, or null
    email        text        not null,                 -- where to reply
    name         text,                                 -- from the account, when signed in
    topic        text        not null,                 -- account | plan | case | bug | idea | other
    message      text        not null,
    source       text        not null default 'web',   -- 'web' or 'app'
    context      jsonb       not null default '{}'::jsonb, -- { "page": "/dashboard" } or { "appVersion": "1.0.0", "platform": "android" }
    status       text        not null default 'open',  -- 'open' | 'resolved'
    resolved_at  timestamptz
);

create index if not exists support_requests_status_idx on public.support_requests (status, created_at desc);
create index if not exists support_requests_user_idx   on public.support_requests (user_id, created_at desc);

alter table public.support_requests enable row level security;
