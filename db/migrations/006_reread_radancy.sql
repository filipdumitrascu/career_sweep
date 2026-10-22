-- 2026-10-22: Radancy jobs (ING, Synopsys) were saved without a country when the site gave it as a code ("DE").
-- Mark only those jobs as outdated, so the next scan re-reads them (no deletes, no downtime).
update jobs set rules_version = 0
where company_id in (select id from companies where platform = 'radancy');
