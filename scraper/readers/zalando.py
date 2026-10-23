"""Zalando jobs: list pages carry their 15 jobs as JSON in the Next.js data stream; each job page states
"Location Germany - Dortmund" and the description."""

import json
import re

from ..fetch import request
from ..geo import countries_in
from ..normalize import html_to_text

BASE = "https://jobs.zalando.com/en/jobs"
JOB = re.compile(r'\{"title":"(?:[^"\\]|\\.)*","id":"\d+".*?"updated_at":"[^"]*"\}')


def list_jobs(c):
    jobs, page, total = {}, 1, 1
    while len(jobs) < total and page <= 100:
        data = request("GET", BASE, params={"page": page}).text.replace('\\"', '"')  # the stream is a JS string
        total = int((re.search(r'"total":(\d+)', data) or [0, 0])[1])
        found = [json.loads(raw) for raw in JOB.findall(data)]
        if not found:
            break
        for j in found:
            # no posted_at: Zalando only gives "updated_at", which isn't the posting date
            jobs[j["id"]] = {"source_id": j["id"], "title": j["title"], "url": f"{BASE}/{j['id']}", "locations": j.get("offices") or []}
        page += 1
    return list(jobs.values())


def detail(c, job):
    page = re.sub(r"<(script|style)\b.*?</\1>", " ", request("GET", job["url"]).text, flags=re.S)
    text = html_to_text(page)
    where = re.search(r"Location\s*(.+?)\s*Contract", text)  # "Germany - Dortmund"
    locs = [", ".join(reversed(where[1].split(" - ")))] if where else job["locations"]
    start = text.find(job["title"])
    return {**job, "locations": locs, "countries": countries_in(" | ".join(locs)), "description": text[max(start, 0):max(start, 0) + 15000]}
