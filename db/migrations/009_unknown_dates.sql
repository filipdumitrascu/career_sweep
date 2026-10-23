-- 2026-10-23: show no date when the company doesn't state one (instead of the day we first saw the job).
-- 1. Allow an empty posting date.
alter table jobs alter column posted_at drop not null, alter column posted_at drop default;
-- 2. Jobs without a date go last in "Newest first": the index keeps them at the end.
drop index if exists jobs_recent;
create index jobs_recent on jobs (posted_at desc nulls last);
-- 3. Clear the dates we made up: sites that state no posting date (Atlassian, Avature = Lenovo/EA,
--    htmlpage = Veridion/Libra Bank, SuccessFactors = BCR), Zalando ("updated", not "posted") and Luxoft (future dates).
update jobs set posted_at = null
where company_id in (select id from companies
                     where platform in ('atlassian', 'avature', 'htmlpage', 'successfactors', 'zalando') or slug = 'luxoft');
