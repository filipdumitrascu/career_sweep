"""Salary stated in a job description: (min, max, currency, period), max None for "starts at X".
Gross (before tax) is what job ads state, in the ad's own currency."""

import re

CUR = r"(?:US\$|C\$|A\$|R\$|\$|€|£|₹|USD|EUR|GBP|RON|CHF|PLN|INR|CAD|AUD|SGD|lei)"
NUM = r"\d{1,3}(?:[.,  ]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?"
AMOUNT = re.compile(rf"(?P<c1>{CUR})\s?(?P<n1>{NUM})(?P<k1>\s?[kK]\b)?|(?P<n2>{NUM})(?P<k2>\s?[kK]\b)?\s?(?P<c2>{CUR})(?![a-z])")
SECOND = re.compile(  # "- $185,000", "to 71,500", "/year in our lowest market up to $185,000/year"
    rf"\s*(?:\((?:USD|EUR|CAD)\))?(?:/\s*[a-z]+)?[^\d$€£\n]{{0,70}}?(?:-|–|—|\bto\b|\bbis\b|până la|\bși\b|\bsi\b|\band\b|\bund\b)\s*(?:{CUR}\s?)?(?P<n>{NUM})(?P<k>\s?[kK]\b)?",
    re.I,
)
FIRST = re.compile(rf"(?P<n>{NUM})(?P<k>\s?[kK])?\s*(?:-|–|—|\bto\b|până la)\s*$", re.I)  # "8000 - " before "12000 RON"
CONTEXT = re.compile(r"sal[aá]r|\bpay\b|compensation|wage|remunerat|stipend|allowance|gehalt|vergütung|brutto|gross|base|range|annual|bonus|equity", re.I)
NOT_SALARY = re.compile(r"\s*(?:billion|million|bn\b|[BM]\b|in damages|(?:usd\s*)?(?:sign|signing|bonus|relocation|referral))", re.I)
BONUS_BEFORE = re.compile(r"(?:sign[- ]?on|signing|bonus|relocation|referral|retention)[^.\d]{0,30}$", re.I)
SYMBOL = {"R$": "BRL", "US$": "USD", "C$": "CAD", "A$": "AUD", "€": "EUR", "£": "GBP", "₹": "INR", "lei": "RON"}
DOLLAR = {"CA": "CAD", "AU": "AUD", "SG": "SGD", "NZ": "NZD", "MX": "MXN", "HK": "HKD"}  # "$" in these countries
PLAUSIBLE = {"year": (5_000, 2_000_000), "month": (300, 100_000), "hour": (5, 1_000)}


def _number(s: str, k: str | None) -> float:
    s = s.replace(" ", "").replace(" ", "")
    if re.fullmatch(r"\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?", s):  # 141,000 / 2.800 / 141,000.00
        whole, _, dec = re.match(r"(.*?)(?:([.,])(\d{1,2}))?$", s).groups()
        value = float(re.sub(r"[.,]", "", whole) + ("." + dec if dec else ""))
    else:  # 21.50 / 1116,90 / 307000
        value = float(s.replace(",", "."))
    return value * 1000 if k else value


def _period(window: str, value: float, monthly: bool = False) -> str:
    w = window.lower()
    if re.search(r"/\s*h(ou)?r\b|per hour|hourly|an hour|pro stunde", w):
        return "hour"
    if re.search(r"/\s*mo(nth)?\b|per month|monthly|a month|pro monat|/monat|lunar|pe lun|por m[eê]s|al mes|mensal", w):
        return "month"
    if re.search(r"/\s*y(ea)?r\b|per year|annual|a year|pro jahr|jährlich|per annum|pe an|por ano|al año|anual", w):
        return "year"
    # Romanian ads (lei/RON) state monthly gross pay, so 15,000 lei is a month, not a year
    return "hour" if value < 200 else "month" if value < (100_000 if monthly else 15_000) else "year"


def _currency(symbol: str, window: str, country: str | None) -> str:
    code = re.search(r"\b(USD|CAD|AUD|EUR|GBP|CHF|SGD)\b", window)
    if symbol == "$":
        return code.group(1) if code else DOLLAR.get(country or "", "USD")
    return SYMBOL.get(symbol, symbol.upper())


def salary(text: str, country: str | None = None) -> tuple[float | None, float | None, str | None, str | None]:
    for m in AMOUNT.finditer(text or ""):
        if NOT_SALARY.match(text, m.end()) or BONUS_BEFORE.search(text, max(0, m.start() - 40), m.start()):
            continue
        before, after = text[max(0, m.start() - 250): m.start()], text[m.end(): m.end() + 40]
        if not (CONTEXT.search(before) or CONTEXT.search(after)):
            continue
        low = _number(m.group("n1") or m.group("n2"), m.group("k1") or m.group("k2"))
        high, end = None, m.end()
        first = FIRST.search(text[max(0, m.start() - 30): m.start()]) if m.group("n2") else None
        r = SECOND.match(text, m.end())
        if first and (prev := _number(first.group("n"), first.group("k") or m.group("k2"))) < low <= 4 * prev:
            low, high = prev, low
        elif r:
            second = _number(r.group("n"), r.group("k") or (m.group("k1") or m.group("k2")))
            if low < second <= 4 * low:
                high, end = second, r.end()
        window = text[max(0, m.start() - 70): end + 60]
        period = _period(window, low, monthly=(m.group("c1") or m.group("c2")).lower() in ("lei", "ron"))
        lo, hi = PLAUSIBLE[period]
        if not lo <= low <= hi:
            continue
        return low, high, _currency(m.group("c1") or m.group("c2"), window, country), period
    return None, None, None, None
