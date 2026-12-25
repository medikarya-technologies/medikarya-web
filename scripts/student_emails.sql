-- MAIN Supabase only. Run after deploying /api/student-emails and setting the
-- production Zoho credentials. The final statement starts automatic delivery.
-- Pause: update public.student_mail_control set enabled = false;
-- Inspect: select campaign, state, count(*) from public.student_mail_log group by 1,2;
begin;
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table if not exists public.student_mail_control (
  id int primary key check (id = 1),
  enabled boolean not null default true,
  activated_at timestamptz not null default now(),
  ticket uuid,
  expires_at timestamptz
);
insert into public.student_mail_control(id) values (1) on conflict do nothing;

create table if not exists public.student_mail_log (
  student text not null,
  campaign text not null,
  case_id text,
  claimed_at timestamptz not null default now(),
  state text not null default 'pending' check (state in ('pending','accepted','uncertain','rejected')),
  primary key (student, campaign)
);
alter table public.student_mail_control enable row level security;
alter table public.student_mail_log enable row level security;
revoke all on public.student_mail_control, public.student_mail_log from public, anon, authenticated;
grant select, update on public.student_mail_control to service_role;
grant select, insert, update on public.student_mail_log to service_role;

-- Use the same clock for the scheduler and the worker. A weekly batch includes
-- only accounts at least two days old when the Sunday window opened.
create or replace function public.student_mail_due(at_time timestamptz default now())
returns table(student text, email text, full_name text, campaign text, case_id text, title text, description text)
language sql stable set search_path = public, pg_temp as $$
  with dates as (
    select at_time at time zone 'Asia/Kolkata' as local_time
  ), timing as (
    select local_time, local_time::date - extract(dow from local_time)::int as sunday from dates
  ), eligible as (
    select p.clerk_user_id as uid, p.email, p.full_name, p.created_at, t.sunday,
      case
        when p.created_at >= cfg.activated_at and p.created_at > at_time - interval '24 hours' then 'welcome'
        when p.created_at >= cfg.activated_at and p.created_at > at_time - interval '48 hours'
          and not exists (select 1 from case_starts where clerk_user_id = p.clerk_user_id)
          and not exists (select 1 from case_attempts where user_id = p.clerk_user_id) then 'reminder'
        when t.local_time >= t.sunday + time '18:00' and t.local_time < t.sunday + 3
          and p.created_at <= ((t.sunday + time '18:00') at time zone 'Asia/Kolkata') - interval '48 hours'
          then 'weekly-' || to_char(t.sunday, 'YYYY-MM-DD')
      end as kind
    from user_profiles p cross join timing t cross join student_mail_control cfg
    where cfg.enabled and p.role = 'student' and left(p.clerk_user_id,5) = 'user_'
      and p.created_at <= at_time and p.email ~ '^[^[:space:],;<>@]+@[^[:space:],;<>@]+$'
      and not exists (select 1 from email_optout where clerk_user_id = p.clerk_user_id)
  ), rotation as (
    select id, case_json->>'displayTitle' as label, case_json->>'displayDescription' as details,
      row_number() over (order by created_at,id) - 1 as pos, count(*) over () as total
    from cases where status = 'published' and difficulty = 'Beginner'
      and nullif(case_json->>'displayTitle','') is not null and case_json->>'live_plan' is null
  )
  select e.uid::text, e.email::text, e.full_name::text, e.kind, c.id::text, c.label, c.details
  from eligible e
  left join lateral (
    select r.* from rotation r where e.kind <> 'welcome'
      and not exists (select 1 from case_starts where clerk_user_id = e.uid and case_id = r.id)
      and not exists (select 1 from case_attempts where user_id = e.uid and case_id = r.id)
    order by mod(r.pos + r.total - mod((e.sunday - date '2026-12-06') / 7, r.total), r.total)
    limit 1
  ) c on true
  where e.kind is not null and (e.kind = 'welcome' or c.id is not null)
    and not exists (select 1 from student_mail_log where student = e.uid and campaign = e.kind)
  order by (e.kind like 'weekly-%'), e.created_at, e.uid limit 2
$$;
revoke all on function public.student_mail_due(timestamptz) from public, anon, authenticated;
grant execute on function public.student_mail_due(timestamptz) to service_role;

-- Issue a short-lived, single-use ticket only when there is mail to send.
-- No persistent credentials in cron commands or HTTP request logs.
select cron.schedule('medikarya-student-emails', '* * * * *', $job$
  with dispatch as (
    update public.student_mail_control set ticket = gen_random_uuid(), expires_at = now() + interval '55 seconds'
    where enabled and exists (select 1 from public.student_mail_due())
    returning ticket
  )
  select net.http_post(
    url := 'https://www.medikarya.in/api/student-emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || ticket),
    body := '{}'::jsonb, timeout_milliseconds := 50000
  ) from dispatch;
$job$);
commit;
