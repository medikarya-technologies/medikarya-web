-- MAIN project (srsqsl…). Students who asked not to get the weekly case email.
-- Written by the /unsubscribe page; read by marketing/outreach/weekly-case.mjs before it sends.
-- Only the server (secret key) touches it: RLS on, no policies.

create table if not exists public.email_optout (
  clerk_user_id text primary key,
  created_at timestamptz not null default now()
);

alter table public.email_optout enable row level security;
