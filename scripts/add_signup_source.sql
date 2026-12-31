-- add_signup_source.sql
-- Run once in the Supabase SQL editor of the MAIN site's project (srsqsl...), not the studio's.
--
-- Where each student account came from (lib/signup-source.ts):
--   signup_source ... first_visit_at: what the browser's first visit said (the site that sent it, and any campaign
--     tags on the link), saved when the account first reaches the dashboard. Only accounts made after this ships.
--   heard_from, heard_from_note, heard_from_at: the student's own answer to "How did you hear about MediKarya?",
--     asked once on the dashboard. Old accounts can answer too.
-- Until these columns exist, the site still works: saving just fails quietly and the question is not shown.

alter table public.user_profiles
    add column if not exists signup_source text,
    add column if not exists signup_host text,
    add column if not exists signup_tags jsonb,
    add column if not exists signup_landing text,
    add column if not exists first_visit_at timestamptz,
    add column if not exists heard_from text,
    add column if not exists heard_from_note text,
    add column if not exists heard_from_at timestamptz;

-- Short values only: these come from a browser.
alter table public.user_profiles drop constraint if exists user_profiles_signup_lengths;
alter table public.user_profiles add constraint user_profiles_signup_lengths check (
    char_length(coalesce(signup_source, '')) <= 40
    and char_length(coalesce(signup_host, '')) <= 120
    and char_length(coalesce(signup_landing, '')) <= 120
    and char_length(coalesce(heard_from, '')) <= 40
    and char_length(coalesce(heard_from_note, '')) <= 200
);

-- Check: all eight columns are there (expect 8).
select count(*) from information_schema.columns
where table_schema = 'public' and table_name = 'user_profiles'
  and column_name in ('signup_source', 'signup_host', 'signup_tags', 'signup_landing', 'first_visit_at', 'heard_from', 'heard_from_note', 'heard_from_at');
