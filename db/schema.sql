-- Apply once: paste into the Supabase SQL editor, or `psql "$DATABASE_URL" -f db/schema.sql`.

create extension if not exists unaccent;  -- so "Iasi" matches "Iași"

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
  skills          text[] not null default '{}',  -- e.g. '{Python,AWS}', read from the description (not stored)
  posted_at       timestamptz not null default now(),  -- company's date, else first time we saw it
  seniority       text,                -- intern|entry|mid|senior|staff|lead|director, null = unknown
  role_family     text,
  work_mode       text,                -- onsite|hybrid|remote
  office_days     smallint,            -- days/week in office, when stated
  employment_type text,                -- full-time|part-time|contract|internship
  degree          text,                -- none|bachelor|master|phd (minimum stated)
  years_min       smallint,            -- minimum years of experience stated
  unique (company_id, source_id)
);

create index if not exists jobs_countries_idx on jobs using gin (countries);
create index if not exists jobs_recent        on jobs (posted_at desc);
create index if not exists jobs_company_idx   on jobs (company_id);

-- Supabase exposes tables through a public REST API; with RLS on and no policies, that API sees nothing.
-- Our scanner and website connect directly as the database owner, which bypasses RLS.
alter table companies enable row level security;
alter table jobs enable row level security;
