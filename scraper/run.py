"""Daily scan. Usage: python -m scraper.run [company-slug ...]   (no slugs = all companies)

Needs DATABASE_URL in the environment. Exits 1 if any company failed, so GitHub emails you.
"""

import logging
import os
import sys
import tomllib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import psycopg

from . import readers
from .geo import places
from .normalize import RULES_VERSION, fold, normalize

log = logging.getLogger("scraper")

COLUMNS = ["source_id", "title", "url", "locations", "countries", "places", "skills", "search_text", "seniority", "role_family",
           "work_mode", "office_days", "employment_type", "degree", "years_min",
           "salary_min", "salary_max", "salary_currency", "salary_period", "rules_version"]
INSERT = (
    f"insert into jobs (company_id, posted_at, {', '.join(COLUMNS)}) "
    # the company's posting date, or null when unknown; a date in the future (Luxoft states "2026-11-01" in October)
    # isn't a real posting date, so it is unknown too
    f"values (%s, case when %s::timestamptz <= now() then %s::timestamptz end, {', '.join(['%s'] * len(COLUMNS))}) "
    # overwrite: a row rewritten here was stored incomplete (by an older scanner version)
    "on conflict (company_id, source_id) do update set posted_at = excluded.posted_at, "
    + ", ".join(f"{c} = excluded.{c}" for c in COLUMNS if c != "source_id")
)


def _detail(reader, company, job):
    try:
        return reader.detail(company, job)
    except Exception as e:  # one broken job must not fail the company; it is retried tomorrow
        log.warning("%s: detail failed for %s: %s", company["slug"], job["source_id"], e)
        return None


def db():
    # prepare_threshold=None: works through Supabase's connection pooler
    return psycopg.connect(os.environ["DATABASE_URL"], prepare_threshold=None)


def scan(company):
    # Short connections only around DB work: fetching a company can take 30+ min (Microsoft, one job at a time),
    # and the pooler drops idle connections ("SSL error: unexpected eof"), which killed the whole run.
    reader = readers.ALL[company["platform"]]
    listed = {j["source_id"]: j for j in reader.list_jobs(company)}
    if not listed:
        raise RuntimeError("0 jobs listed - reader is probably broken")

    with db() as conn:
        company_id = conn.execute(
            "insert into companies (slug, name, domain, platform) values (%s, %s, %s, %s) "
            "on conflict (slug) do update set name = excluded.name, domain = excluded.domain, platform = excluded.platform "
            "returning id",
            (company["slug"], company["name"], company.get("domain"), company["platform"]),
        ).fetchone()[0]
        # rows read with older rules (or by an older scanner) are fetched again and rewritten
        stored = dict(conn.execute("select source_id, rules_version >= %s from jobs where company_id = %s", (RULES_VERSION, company_id)).fetchall())

    new = [j for sid, j in listed.items() if not stored.get(sid)]
    if hasattr(reader, "detail") and new:
        with ThreadPoolExecutor(getattr(reader, "DETAIL_WORKERS", 4)) as pool:
            new = [j for j in pool.map(lambda j: _detail(reader, company, j), new) if j]
    rows = [normalize(j) for j in new]
    for r in rows:
        r["search_text"] = fold(" ".join([r["title"], *r["skills"], company["name"]]))
        r["places"] = places(r["locations"], r.get("countries") or [])
        r["rules_version"] = RULES_VERSION

    gone = list(stored.keys() - listed.keys())  # no longer on the company's site

    with db() as conn, conn.transaction():
        with conn.cursor() as cur:
            cur.executemany(INSERT, [(company_id, r.get("posted_at"), r.get("posted_at"), *(r.get(c) for c in COLUMNS)) for r in rows])
        # A sudden big drop means a partial/broken listing, not mass removal: keep the jobs until a good scan.
        removed = 0
        if len(listed) >= 0.5 * len(stored):
            removed = conn.execute("delete from jobs where company_id = %s and source_id = any(%s)", (company_id, gone)).rowcount
        else:
            log.warning("%s: listed %d but %d are stored - not removing any", company["slug"], len(listed), len(stored))
        conn.execute(
            "update companies set last_scan_at = now(), last_scan_ok = true, last_scan_jobs = %s where id = %s",
            (len(listed), company_id),
        )
    log.info("%s: %d listed, %d new or repaired, %d removed", company["slug"], len(listed), len(rows), removed)


def main(slugs: list[str]) -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    companies = tomllib.loads((Path(__file__).parent / "companies.toml").read_text())["company"]
    if slugs:
        companies = [c for c in companies if c["slug"] in slugs]

    failed = []
    for company in companies:
        try:
            scan(company)
        except Exception:
            log.exception("%s: scan failed", company["slug"])
            failed.append(company["slug"])
            try:
                with db() as conn:
                    conn.execute("update companies set last_scan_at = now(), last_scan_ok = false where slug = %s", (company["slug"],))
            except Exception:  # the DB itself may be the problem; the next company tries again
                log.exception("%s: could not record the failure", company["slug"])
    with db() as conn:
        conn.execute("refresh materialized view country_counts")
        conn.execute("refresh materialized view place_counts")
    if failed:
        log.error("failed: %s", ", ".join(failed))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
