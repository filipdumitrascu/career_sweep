"""Apple jobs: search API (needs a CSRF token from the site first), 20 jobs per page, summary included."""

from ..fetch import request, session
from ..geo import countries_in

BASE = "https://jobs.apple.com"


def list_jobs(c):
    token = request("GET", f"{BASE}/api/v1/CSRFToken").headers["x-apple-csrf-token"]
    headers = {"x-apple-csrf-token": token, "origin": BASE, "referer": f"{BASE}/en-us/search"}
    jobs, page, total = {}, 1, 1
    while len(jobs) < total:
        d = request("POST", f"{BASE}/api/v1/search", headers=headers,
                    json={"query": "", "filters": {}, "page": page, "locale": "en-us", "sort": "newest",
                          "format": {"longDate": "MMMM D, YYYY", "mediumDate": "MMM D, YYYY"}}).json()["res"]  # 0 results without "format"
        total = d["totalRecords"]
        if not d["searchResults"]:
            break
        for j in d["searchResults"]:
            locs = [", ".join(filter(None, [l.get("city"), l.get("countryName")])) or l["name"] for l in j["locations"]]
            jobs[j["positionId"]] = {
                "source_id": j["positionId"],
                "title": j["postingTitle"],
                "url": f"{BASE}/en-us/details/{j['positionId']}/{j.get('transformedPostingTitle', '')}",
                "description": j.get("jobSummary"),
                "posted_at": j.get("postDateInGMT"),
                "locations": locs,
                "countries": countries_in(" | ".join(l["countryName"] for l in j["locations"])),
                "employment_type": "part-time" if "part-time" in j["postingTitle"].lower() else None,
            }
        page += 1
    session.cookies.clear()  # the CSRF cookie belongs to this scan only
    return list(jobs.values())
