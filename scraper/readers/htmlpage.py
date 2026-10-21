"""Small careers sites without a hiring platform: a list page with links, one page per job.
Config: list_url, link (regex for job URLs), location (where the company's jobs are, e.g. "Bucharest, Romania")."""

import html
import re
from urllib.parse import urljoin

from ..fetch import request
from ..geo import countries_in


def list_jobs(c):
    page = request("GET", c["list_url"]).text
    urls = dict.fromkeys(urljoin(c["list_url"], u) for u in re.findall(r'href="(%s)"' % c["link"], page))
    return [{"source_id": u.rstrip("/").rsplit("/", 1)[-1], "title": "", "url": u,
             "locations": [c["location"]], "countries": countries_in(c["location"])} for u in urls]


def detail(c, job):
    page = request("GET", job["url"]).text
    title = re.search(r"<title>(.*?)</title>", page, re.S)
    body = re.search(r"<main[^>]*>(.*?)</main>", page, re.S) or re.search(r"<body[^>]*>(.*?)</body>", page, re.S)
    body = re.sub(r"<(script|style|nav|header|footer)\b.*?</\1>", " ", body.group(1) if body else "", flags=re.S)
    return {**job, "title": html.unescape(title.group(1).split("|")[0]).strip() if title else job["source_id"], "description": body}
