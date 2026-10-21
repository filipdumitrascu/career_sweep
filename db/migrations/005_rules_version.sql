-- 2026-10-21: re-read every job with fixed rules ("International" is not an intern, "18 years of age" is not
-- experience, internship is a level not an employment type). No data is deleted: the next scan rewrites
-- each job in place while the site keeps working. Run in Supabase BEFORE pushing the code.
alter table jobs add column if not exists rules_version smallint not null default 0;
