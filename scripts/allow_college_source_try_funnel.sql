-- allow_college_source_try_funnel.sql
-- Run once in the Supabase SQL editor of the MAIN site's project (srsqsl...), not the studio's.
--
-- The /try funnel (try_funnel, scripts/create_try_funnel.sql) records where a visit began. Until now only a Meta ad
-- ("meta"); this also allows "college": a visit from a link in our emails to medical colleges (?ref=college), so we can
-- see whether deans and faculty open the free case. Until this is run, such visits are still counted, without a source.

alter table public.try_funnel drop constraint if exists try_funnel_ad_source_check;
alter table public.try_funnel add constraint try_funnel_ad_source_check check (ad_source in ('meta', 'college'));
