"""SAP SuccessFactors career sites (BCR...). Config: base (e.g. https://erstegroup-careers.com/bcr),
location_class (the row span holding the city; default jobLocation), country (default for the site)."""

import html
import re

from ..fetch import request

PAGE = 25


def _text(s: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def list_jobs(c):
    root = re.match(r"https?://[^/]+", c["base"]).group(0)
    jobs, start, total = {}, 0, 1
    while start < total:
        page = request("GET", f"{c['base']}/search/", params={"q": "", "startrow": start}).text
        total = int((re.search(r"of\s*<b>([\d,]+)</b>", page) or [0, "0"])[1].replace(",", ""))
        rows = re.findall(r'<tr class="data-row[^"]*">(.*?)</tr>', page, re.S)
        if not rows:
            break
        for row in rows:
            link = re.search(r'href="([^"]*/job/[^"]+?(\d+)/)"[^>]*class="jobTitle-link"|class="jobTitle-link"[^>]*href="([^"]*/job/[^"]+?(\d+)/)"', row)
            title = re.search(r'class="jobTitle-link"[^>]*>(.*?)</a>', row, re.S)
            if not (link and title):
                continue
            href, jid = (link.group(1), link.group(2)) if link.group(1) else (link.group(3), link.group(4))
            city = re.search(r'class="%s"[^>]*>(.*?)</span>' % c.get("location_class", "jobLocation"), row, re.S)
            jobs.setdefault(jid, {
                "source_id": jid,
                "title": _text(title.group(1)),
                "url": root + href,
                "locations": [_text(city.group(1))] if city and _text(city.group(1)) else [],
                "countries": [c["country"]] if c.get("country") else [],
            })
        start += len(rows)
    return list(jobs.values())


def detail(c, job):
    page = request("GET", job["url"]).text
    body = re.search(r'<span class="jobdescription">(.*?)</span>\s*</div>', page, re.S) or re.search(r'itemprop="description"[^>]*>(.*?)</', page, re.S)
    return {**job, "description": body.group(1) if body else ""}
