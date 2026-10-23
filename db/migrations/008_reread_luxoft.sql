-- 2026-10-23: Luxoft's remote jobs were saved without a location (their page names only the country they hire in).
-- Mark Luxoft's jobs as outdated so the next scan re-reads them; their posting dates are kept.
update jobs set rules_version = 0
where company_id in (select id from companies where slug = 'luxoft');
