-- 2026-10-21: faster Explore page. Run once in the Supabase SQL editor (already included in schema.sql for new setups).

-- 1. Search text + trigram index, so "python engineer" uses an index instead of reading every job.
create extension if not exists pg_trgm;
alter table jobs add column if not exists search_text text not null default '';
update jobs j set search_text = lower(unaccent(j.title || ' ' || array_to_string(j.skills, ' ') || ' ' || c.name))
from companies c where c.id = j.company_id;
create index if not exists jobs_search_trgm on jobs using gin (search_text gin_trgm_ops);

-- 2. Filter counts computed once per scan instead of on every click.
create materialized view if not exists company_counts as
  select company_id, count(*)::int as jobs from jobs group by company_id;
create materialized view if not exists country_counts as
  select code, count(*)::int as jobs from jobs, unnest(countries) code group by code;
