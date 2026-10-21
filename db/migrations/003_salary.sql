-- 2026-10-21: salary from the job ad. Run once in the Supabase SQL editor, THEN push, THEN run the
-- "Daily job scan" workflow from GitHub (~40 min). Descriptions aren't stored, so existing jobs are refilled.
-- This refill also repairs the search text and city names the previous refill left empty.

alter table jobs add column if not exists salary_min numeric(12, 2);
alter table jobs add column if not exists salary_max numeric(12, 2);
alter table jobs add column if not exists salary_currency text;
alter table jobs add column if not exists salary_period text;

delete from jobs;
refresh materialized view company_counts;
refresh materialized view country_counts;
refresh materialized view place_counts;
