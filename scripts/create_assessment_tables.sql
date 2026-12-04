-- MAIN project (srsqsl…). The skills assessment (medikarya.in/training/assess).
-- Only the server (secret key) touches these: RLS on, no policies.

-- Who is taking an assessment, as they want to be named on the scorecard. One row per account and role, written
-- when they press Begin (app/training/assess/[role]). The registration number is as the candidate typed it: the
-- scorecard says it was not checked.
create table if not exists public.assessment_candidates (
  clerk_user_id text not null,
  role text not null check (role in ('nurse', 'doctor')),
  full_name text not null,
  registration text,
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (clerk_user_id, role)
);

alter table public.assessment_candidates enable row level security;

-- Every time an assessment round is opened (the start route). `resumed` is true when the browser still had the
-- round in progress and carried on with it; a fresh open after the first means the candidate left and started the
-- round again, and the scorecard says so.
create table if not exists public.assessment_opens (
  id bigint generated always as identity primary key,
  clerk_user_id text not null,
  case_id text not null,
  resumed boolean not null default false,
  opened_at timestamptz not null default now()
);

create index if not exists assessment_opens_user_case on public.assessment_opens (clerk_user_id, case_id);

alter table public.assessment_opens enable row level security;
