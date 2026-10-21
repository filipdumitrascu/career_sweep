"""IBM careers search API (Elasticsearch behind ibm.com/careers). Job pages block bots, so the search teaser is the description."""

from ..fetch import post_json
from ..geo import countries_in

PAGE = 100
FIELDS = ["title", "url", "description", "dcdate", "field_keyword_05", "field_keyword_17", "field_keyword_18", "field_keyword_19", "field_text_01"]
MODE = {"hybrid": "hybrid", "remote": "remote", "on-site": "onsite", "onsite": "onsite", "in office": "onsite"}


def list_jobs(c):
    jobs, start, total = [], 0, 1
    while start < total:
        d = post_json("https://www-api.ibm.com/search/api/v2", {"appId": "careers", "scopes": ["careers2"], "query": {"bool": {"must": []}},
                                                              "size": PAGE, "from": start, "lang": "zz", "sm": {"query": "", "lang": "zz"}, "_source": FIELDS})["hits"]
        total, page = d["total"]["value"], d["hits"]
        if not page:
            break
        for h in page:
            j = h["_source"]
            loc, country = j.get("field_keyword_19") or "", j.get("field_keyword_05") or ""  # "Markham, CA", "Canada"
            jobs.append({
                "source_id": str(j.get("field_text_01") or h["_id"]),
                "title": j["title"],
                "url": j["url"],
                "description": j.get("description"),
                "posted_at": j.get("dcdate"),
                "locations": [f"{loc.rsplit(',', 1)[0]}, {country}" if loc and country else loc or country],
                "countries": countries_in(country),
                "work_mode": MODE.get((j.get("field_keyword_17") or "").lower()),
                "seniority": "intern" if j.get("field_keyword_18") == "Internship" else None,
            })
        start += len(page)
    return jobs
