-- 2026-10-21: city names for the continent -> country -> city location filter.
-- Run once in the Supabase SQL editor, THEN run the "Daily job scan" workflow by hand to refill (~40 min).

alter table jobs add column if not exists places text[] not null default '{}';
create index if not exists jobs_places_idx on jobs using gin (places);
create materialized view if not exists place_counts as
  select place, count(*)::int as jobs from jobs, unnest(places) place group by place;

-- Existing jobs have no city names yet; the scanner only processes new jobs, so start over.
delete from jobs;
refresh materialized view company_counts;
refresh materialized view country_counts;
refresh materialized view place_counts;
