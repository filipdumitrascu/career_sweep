"""EPAM careers API: 50 jobs per page with descriptions, countries and cities."""

from ..fetch import get_json
from ..geo import countries_in

BASE = "https://careers.epam.com"
MODE = {"Remote": "remote", "Hybrid": "hybrid", "Office": "onsite"}


def list_jobs(c):
    jobs, start, total = {}, 0, 1
    while start < total:
        d = get_json(f"{BASE}/api/jobs/v2/search/careers-i18n", params={"lang": "en", "websiteLocale": "en-us", "size": 50, "from": start})["data"]
        total = d["total"]
        if not d["jobs"]:
            break
        for j in d["jobs"]:
            cities = [f"{x['name']}, {(x.get('country') or {}).get('name', '')}".strip(", ") for x in j.get("city") or []]
            countries = [x["name"] for x in j.get("country") or []]
            jobs[j["uid"]] = {
                "source_id": j["uid"],
                "title": j["name"],
                "url": BASE + j["seo"]["url"],
                "description": " ".join(filter(None, [j.get("description"), str(j.get("category") or "")])),
                "posted_at": j.get("created_at"),
                "locations": cities or countries,
                "countries": countries_in(" | ".join(countries + cities)),
                "work_mode": MODE.get(j.get("vacancy_type")),
            }
        start += len(d["jobs"])
    return list(jobs.values())
