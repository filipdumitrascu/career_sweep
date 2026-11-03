"""Schwarz Group careers sites (Schwarz Digits, the former Schwarz IT). Config: host (e.g. schwarz-digits.de).
The search API gives title, city and level, but its job links are often wrong (it spells "&" as "and", the site
drops it), so the real links come from the site's two job sitemaps (German and English, together every job).
Each job page carries schema.org JobPosting data: date, description and country."""

import re

from ..fetch import post_json, request
from ..geo import countries_in
from .jsonld import apply_posting, job_posting

PAGE = 100
LEVEL = {  # the API's "entryLevel" (German and English labels)
    "Ausbildung": "intern", "Duales Studium": "intern", "Abiprogramm": "intern", "Schülerpraktikum": "intern",
    "Praktikum/Werkstudententätigkeit": "intern", "Internship/working student position": "intern",
    "Berufseinsteiger": "entry", "Entry-level professional": "entry",
}


def _id(url: str) -> str:
    return re.search(r"(GT\d+|\d+)/?$", url).group(1)  # ".../cloud-engineer-m-w-d-GT4175" or ".../engineer-m-f-d-48149"


def list_jobs(c):
    api, page, total = {}, 1, 1
    while len(api) < total:
        d = post_json(f"https://{c['host']}/en/api/v1/job/search",
                      {"page": page, "perPage": PAGE, "includeAllLanguages": True, "filters": {}})
        total = d["pagination"]["totalCount"]
        if not d["jobs"]:
            break
        api.update((_id(j["url"]), j) for j in d["jobs"])  # the API's slug is wrong, its id ending is right
        page += 1
    jobs = {}  # a job can be in both sitemaps (German and English page): the English one, read last, wins
    for sitemap in (f"https://{c['host']}/sitemap/jobs.xml", f"https://{c['host']}/en/sitemap/jobs.xml"):
        for url in re.findall(r"<loc>([^<]+)</loc>", request("GET", sitemap).text):
            j = api.get(sid := _id(url))
            if not j:  # in the sitemap but no longer searchable
                continue
            city = (j.get("location") or "").strip()
            jobs[sid] = {
                "source_id": sid,
                "title": j["title"],
                "url": url,
                "locations": [city] if city else [],
                "countries": countries_in(city),
                "seniority": LEVEL.get(j.get("entryLevel")),
            }
    return list(jobs.values())


def detail(c, job):
    out = apply_posting(job, job_posting(request("GET", job["url"]).text))
    # The page's address is often the German head office, even for Sofia or Bucharest jobs, and has no city. So the
    # city comes from the API, and its country from the city when we know it, else from the page ("Minden, DE").
    countries = job["countries"] or out["countries"]
    city = job["locations"][0] if job["locations"] else None
    out["countries"] = countries
    out["locations"] = [f"{city}, {countries[0]}" if countries else city] if city else out["locations"]
    return out
