-- 2026-10-21: company job counts are no longer shown. Optional cleanup; nothing uses this view anymore.
drop materialized view if exists company_counts;
