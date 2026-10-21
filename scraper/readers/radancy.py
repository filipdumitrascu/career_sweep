"""Radancy (TalentBrew) careers sites (Synopsys, ING...). Config: base (site root incl. language, e.g. https://careers.ing.com/en).
The list comes as JSON-wrapped HTML; each job page carries schema.org JobPosting data (JSON-LD)."""

import html
import json
import re
from urllib.parse import urljoin

from ..fetch import request
from ..geo import countries_in

PAGE = 100
CARD = re.compile(r'<a[^>]+href="(/[^"]*job/[^"]+)"[^>]*data-job-id="(\d+)"[^>]*>(.*?)</a>', re.S)


def _text(s: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def list_jobs(c):
    jobs, page, pages = {}, 1, 1
    while page <= pages:
        params = {"CurrentPage": page, "RecordsPerPage": PAGE, "SearchResultsModuleName": "Search Results",
                  "SearchFiltersModuleName": "Search Filters", "SearchType": 5, "IsPagination": "True"}
        r = request("GET", f"{c['base']}/search-jobs/results", params=params, headers={"X-Requested-With": "XMLHttpRequest"}).json()["results"]
        pages = int((re.search(r'data-total-pages="(\d+)"', r) or [0, 1])[1])
        for link, jid, card in CARD.findall(r):
            title = re.search(r"<h2[^>]*>(.*?)</h2>", card, re.S)
            loc = re.search(r'job-location[^>]*>(.*?)<', card, re.S)
            jobs.setdefault(jid, {
                "source_id": jid,
                "title": _text(title.group(1) if title else card),
                "url": urljoin(c["base"] + "/", link),
                "locations": [_text(loc.group(1))] if loc else [],
            })
        page += 1
    return list(jobs.values())


def detail(c, job):
    page = request("GET", job["url"]).text
    posting = {}
    for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', page, re.S):
        try:
            data = json.loads(block)
        except ValueError:
            continue
        if "JobPosting" in str(data.get("@type")):
            posting = data
            break
    places = posting.get("jobLocation") or []
    places = places if isinstance(places, list) else [places]
    locs = [", ".join(filter(None, [(p.get("address") or {}).get(k) for k in ("addressLocality", "addressRegion", "addressCountry")]))
            for p in places] or job["locations"]
    locs = [loc for loc in locs if loc]
    return {**job, "locations": locs, "countries": countries_in(" | ".join(locs)),
            "description": posting.get("description"), "posted_at": posting.get("datePosted")}
