create extension if not exists unaccent;  -- so "Iasi" matches "Iași"
create extension if not exists pg_trgm;   -- index for "contains" search

create table if not exists companies (
  id             serial primary key,
  slug           text unique not null,
  name           text not null,
  domain         text,                 -- used for the logo
  platform       text not null,        -- which reader scans it (workday, greenhouse, ...)
  last_scan_at   timestamptz,
  last_scan_ok   boolean,
  last_scan_jobs int
);

create table if not exists jobs (
  id              bigserial primary key,
  company_id      int not null references companies on delete cascade,
  source_id       text not null,       -- the job's id on the company's site
  title           text not null,
  url             text not null,       -- official job page ("Apply" button)
  locations       text[] not null default '{}',  -- display strings, e.g. 'Bucharest, Romania'
  countries       text[] not null default '{}',  -- ISO-2 codes, e.g. '{RO,DE}'
  places          text[] not null default '{}',  -- 'Country:City' for the location filter, e.g. '{RO:Bucharest}'
  skills          text[] not null default '{}',  -- e.g. '{Python,AWS}', read from the description (not stored)
  search_text     text not null default '',      -- lowercase, no accents: title + skills + company (search box)
  posted_at       timestamptz,         -- the company's posting date; null when the site doesn't state one
  seniority       text,                -- intern|entry|mid|senior|staff|lead|director, null = unknown
  role_family     text,
  work_mode       text,                -- onsite|hybrid|remote
  office_days     smallint,            -- days/week in office, when stated
  employment_type text,                -- full-time|part-time|contract (internships are a level)
  degree          text,                -- none|bachelor|master|phd (minimum stated)
  years_min       smallint,            -- minimum years of experience stated
  salary_min      numeric(12, 2),      -- gross pay stated in the ad, in salary_currency
  salary_max      numeric(12, 2),      -- null when the ad gives one number ("starts at")
  salary_currency text,                -- ISO code, e.g. EUR, USD, RON
  salary_period   text,                -- year|month|hour
  rules_version   smallint not null default 0,  -- extraction rules used; older rows get re-read
  unique (company_id, source_id)
);

create index if not exists jobs_countries_idx on jobs using gin (countries);
create index if not exists jobs_recent        on jobs (posted_at desc nulls last);  -- unknown dates sort last
create index if not exists jobs_company_idx   on jobs (company_id);
create index if not exists jobs_places_idx    on jobs using gin (places);
create index if not exists jobs_search_trgm   on jobs using gin (search_text gin_trgm_ops);

-- Filter counts, refreshed by the scanner after each run (cheaper than counting on every click).
create materialized view if not exists country_counts as
  select code, count(*)::int as jobs from jobs, unnest(countries) code group by code;
create materialized view if not exists place_counts as
  select place, count(*)::int as jobs from jobs, unnest(places) place group by place;

-- Supabase exposes tables through a public REST API; with RLS on and no policies, that API sees nothing.
-- Our scanner and website connect directly as the database owner, which bypasses RLS.
alter table companies enable row level security;
alter table jobs enable row level security;
