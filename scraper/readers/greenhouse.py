"""Greenhouse public job board API: every job with its description in one request. Config: board."""

import html

from ..fetch import get_json
from ..geo import countries_in


def list_jobs(c):
    d = get_json(f"https://boards-api.greenhouse.io/v1/boards/{c['board']}/jobs", params={"content": "true"})
    return [
        {
            "source_id": str(j["id"]),
            "title": j["title"],
            "url": j["absolute_url"],
            "description": html.unescape(j.get("content") or ""),  # content arrives HTML-escaped
            "posted_at": j.get("first_published"),  # "updated_at" is not a posting date
            "locations": [j["location"]["name"]],
            # "country" in companies.toml covers boards with locations like "Headquarters eMAG Group"
            "countries": countries_in(j["location"]["name"]) or ([c["country"]] if c.get("country") else []),
        }
        for j in d["jobs"]
    ]
