"""Bolt careers: the positions page embeds every position as JSON in its Next.js data stream
(only the first 20 are rendered as HTML rows)."""

import json
import re

from ..fetch import request

BASE = "https://bolt.eu/en/careers/positions/"
POSITION = re.compile(r'\{"id":"([0-9a-f-]{36})","header":\{"roleTitle":"(.*?)","parentTeamTitle":"(.*?)","locations":(\[.*?\])\}'
                      r',"body":\{"description":"(.*?)","jobPostedDate":"\$D([^"]+)"')


def list_jobs(c):
    data = request("GET", BASE).text.replace('\\"', '"')  # the stream is a JS string with escaped quotes
    jobs = {}
    for jid, title, team, locations, description, posted in POSITION.findall(data):
        locs = json.loads(locations)
        jobs.setdefault(jid, {
            "source_id": jid,
            "title": title,
            "url": f"{BASE}{jid}/",
            "posted_at": posted,
            "locations": [", ".join(filter(None, [loc.get("city"), loc.get("country")])) for loc in locs],
            "countries": [loc["countryCode"].upper() for loc in locs if loc.get("countryCode")],
            "description": "" if description.startswith("$") else description,  # "$25" = text stored elsewhere in the stream
        })
    return list(jobs.values())
