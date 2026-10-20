"""Microsoft careers (Eightfold PCSX API behind apply.careers.microsoft.com). 10 jobs per page."""

import time
from datetime import datetime, timezone

from ..fetch import get_json
from ..normalize import office_days

BASE = "https://apply.careers.microsoft.com/api/pcsx"
DETAIL_WORKERS = 1  # Microsoft answers 403 when we fetch details in parallel


def list_jobs(c):
    jobs, start, total = {}, 0, 1
    while start < total:
        d = get_json(f"{BASE}/search", params={"domain": "microsoft.com", "query": "", "location": "", "start": start, "sort_by": "timestamp"})["data"]
        total = d["count"]
        if not d["positions"]:
            break
        for p in d["positions"]:
            jobs[str(p["id"])] = {
                "source_id": str(p["id"]),
                "title": p["name"],
                "url": f"https://apply.careers.microsoft.com/careers/job/{p['id']}",
                "posted_at": datetime.fromtimestamp(p["postedTs"], timezone.utc) if p.get("postedTs") else None,
                "locations": p.get("locations") or [],
                "countries": list(dict.fromkeys(s.split(", ")[-1] for s in p.get("standardizedLocations") or [])),
            }
        start += len(d["positions"])
    return list(jobs.values())


def detail(c, job):
    time.sleep(0.5)
    d = get_json(f"{BASE}/position_details", params={"domain": "microsoft.com", "position_id": job["source_id"]})["data"]
    site = " ".join(d.get("efcustomTextWorkSite") or []).lower()  # e.g. "2 days / week in-office"
    etype = " ".join(d.get("efcustomTextEmploymentType") or []).lower()
    return {
        **job,
        "description": d.get("jobDescription"),
        "office_days": 5 if "fully on-site" in site else office_days(site),
        "employment_type": "part-time" if "part" in etype else "full-time" if "full" in etype else None,
    }
