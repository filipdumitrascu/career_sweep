-- 2026-10-22: some sites (Luxoft) state posting dates in the future. The scanner now saves those as the day it
-- first sees the job; this fixes the rows already saved. Safe to run anytime.
update jobs set posted_at = now() where posted_at > now();
