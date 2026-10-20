import time

import requests

session = requests.Session()
session.headers["User-Agent"] = "Mozilla/5.0 (compatible; CareerSweepBot/0.1; job aggregator)"


def request(method: str, url: str, **kw) -> requests.Response:
    """HTTP with 3 retries on network errors, 429 and 5xx. Raises on final failure."""
    for attempt in range(3):
        try:
            r = session.request(method, url, timeout=30, **kw)
            if r.status_code != 429 and r.status_code < 500:
                r.raise_for_status()
                return r
        except (requests.ConnectionError, requests.Timeout):
            if attempt == 2:
                raise
        time.sleep(2 ** (attempt + 1))
    r.raise_for_status()
    return r


def get_json(url: str, **kw):
    return request("GET", url, **kw).json()


def post_json(url: str, body: dict):
    return request("POST", url, json=body).json()
