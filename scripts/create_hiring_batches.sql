-- MAIN project (srsqsl…). Hiring batches for the skills assessment (medikarya.in/training).
-- Only the server (secret key) touches these: RLS on, no policies.

-- One batch per hospital or recruiter and role, made in Admin → Hiring batches. Candidates join it through
-- medikarya.in/training/join/<code>; the hospital reads everyone's results on one private page.
create table if not exists public.assessment_batches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  org_name text not null,
  role text not null check (role in ('nurse', 'doctor')),
  max_candidates int not null default 100 check (max_candidates between 1 and 1000),
  closes_at timestamptz not null,
  active boolean not null default true,
  created_by text not null,
  created_at timestamptz not null default now()
);

alter table public.assessment_batches enable row level security;

-- Who joined which batch. Joining is the candidate's agreement that the hospital sees their name, registration
-- number, email and scorecard.
create table if not exists public.assessment_batch_members (
  batch_id uuid not null references public.assessment_batches (id) on delete cascade,
  clerk_user_id text not null,
  joined_at timestamptz not null default now(),
  primary key (batch_id, clerk_user_id)
);

create index if not exists assessment_batch_members_user on public.assessment_batch_members (clerk_user_id);

alter table public.assessment_batch_members enable row level security;
