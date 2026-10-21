"""Globant careers API (career.globant.com). 10 jobs per page, descriptions included."""

from ..fetch import post_json
from ..geo import countries_in


def list_jobs(c):
    jobs, page, pages = [], 1, 1
    while page <= pages:
        d = post_json("https://career.globant.com/api/sap/job-requisition-v1", {"page": page, "q": "", "country": "", "deparment": ""})
        pages = d.get("totalPages") or 1
        for j in d["jobRequisition"]:
            jobs.append({
                "source_id": str(j["jobReqId"]),
                "title": j["jobTitle"],
                "url": "https://career.globant.com/",  # jobs open in a side panel; there is no page per job
                "description": j.get("jobDescription"),
                "posted_at": j.get("createdDateTime"),
                "locations": [j.get("location") or j.get("country") or ""],
                "countries": countries_in(j.get("location") or j.get("country") or ""),
            })
        page += 1
    return jobs
