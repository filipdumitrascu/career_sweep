"""Workday: one reader for every company on *.myworkdayjobs.com. Config: host, tenant, site."""

from ..fetch import get_json, post_json

PAGE = 20  # Workday's maximum


def _base(c):
    return f"https://{c['host']}/wday/cxs/{c['tenant']}/{c['site']}"


def list_jobs(c):
    # shortcut: Workday stops paging at 2000 results; split by location facet if a company ever exceeds that.
    jobs, offset, total = [], 0, None
    while total is None or offset < total:
        d = post_json(f"{_base(c)}/jobs", {"limit": PAGE, "offset": offset, "searchText": "", "appliedFacets": {}})
        total = total or d["total"]  # only the first page reports the total
        if not d["jobPostings"]:
            break
        # some entries come without a link or title (Intel, NXP): skip them
        jobs += [{"source_id": p["externalPath"], "title": p["title"]} for p in d["jobPostings"] if p.get("externalPath") and p.get("title")]
        offset += PAGE
    return jobs


def detail(c, job):
    i = get_json(_base(c) + job["source_id"])["jobPostingInfo"]
    country = (i.get("jobRequisitionLocation") or {}).get("country") or {}
    time_type = (i.get("timeType") or "").lower()
    return {
        **job,
        "url": i["externalUrl"],
        "description": i.get("jobDescription"),
        "posted_at": i.get("startDate"),
        "locations": [i["location"], *i.get("additionalLocations", [])] if i.get("location") else [],
        # shortcut: Workday only gives the country of the main location, not of additionalLocations.
        "countries": [country["alpha2Code"]] if country.get("alpha2Code") else [],
        "employment_type": "part-time" if "part" in time_type else "full-time" if "full" in time_type else None,
    }
