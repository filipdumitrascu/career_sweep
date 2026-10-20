import re
import unicodedata

# shortcut: hand list of common countries for free-text locations; add entries when a new company needs them.
COUNTRY_NAMES = {
    "romania": "RO", "germany": "DE", "deutschland": "DE", "france": "FR", "spain": "ES", "portugal": "PT", "italy": "IT",
    "netherlands": "NL", "belgium": "BE", "luxembourg": "LU", "ireland": "IE", "united kingdom": "GB", "uk": "GB",
    "england": "GB", "scotland": "GB", "switzerland": "CH", "austria": "AT",
    "poland": "PL", "czech republic": "CZ", "czechia": "CZ", "slovakia": "SK", "hungary": "HU", "bulgaria": "BG",
    "serbia": "RS", "croatia": "HR", "slovenia": "SI", "greece": "GR", "cyprus": "CY", "malta": "MT",
    "moldova": "MD", "ukraine": "UA", "lithuania": "LT", "latvia": "LV", "estonia": "EE", "finland": "FI",
    "sweden": "SE", "norway": "NO", "denmark": "DK", "iceland": "IS", "turkey": "TR", "türkiye": "TR", "israel": "IL",
    "united states": "US", "usa": "US", "us": "US", "canada": "CA", "mexico": "MX", "brazil": "BR",
    "argentina": "AR", "chile": "CL", "colombia": "CO", "india": "IN", "china": "CN", "japan": "JP",
    "south korea": "KR", "korea": "KR", "australia": "AU", "new zealand": "NZ",
    "united arab emirates": "AE", "uae": "AE", "saudi arabia": "SA", "south africa": "ZA",
    "egypt": "EG", "nigeria": "NG", "kenya": "KE", "indonesia": "ID", "malaysia": "MY", "philippines": "PH",
    "thailand": "TH", "vietnam": "VN", "taiwan": "TW", "costa rica": "CR",
}
CITY_HINTS = {
    "bucharest": "RO", "bucuresti": "RO", "cluj": "RO", "iasi": "RO", "timisoara": "RO", "brasov": "RO",
    "london": "GB", "dublin": "IE", "dubai": "AE", "hong kong": "HK", "singapore": "SG",
    "new york": "US", "san francisco": "US", "seattle": "US", "toronto": "CA", "paris": "FR", "berlin": "DE",
    "munich": "DE", "amsterdam": "NL", "madrid": "ES", "barcelona": "ES", "warsaw": "PL", "tokyo": "JP",
    "nyc": "US", "sf": "US", "chicago": "US", "atlanta": "US", "sea": "US", "chi": "US", "atl": "US", "dc": "US",
    "bengaluru": "IN", "bangalore": "IN", "hyderabad": "IN", "sydney": "AU", "melbourne": "AU", "cdmx": "MX",
}
COUNTRIES = {**COUNTRY_NAMES, **CITY_HINTS}
_PATTERN = re.compile(r"\b(" + "|".join(sorted(map(re.escape, COUNTRIES), key=len, reverse=True)) + r")\b", re.I)


def countries_in(text: str) -> list[str]:
    """ISO-2 codes of every country mentioned in a free-text location, in order, no duplicates."""
    return list(dict.fromkeys(COUNTRIES[m.lower()] for m in _PATTERN.findall(text or "")))


CITY_ALIASES = {"bucuresti": "Bucharest", "munchen": "Munich", "bangalore": "Bengaluru", "nyc": "New York",
                "new york city": "New York", "sf": "San Francisco"}
NOT_A_CITY = re.compile(r"remote|multiple|anywhere|various|hybrid|virtual|location|^n/?a$", re.I)


def city_of(location: str, platform: str) -> str | None:
    """'Iași, IS, Romania' -> 'Iasi'; None when the location names no city ('Remote', 'Romania')."""
    if platform == "microsoft":  # "India, Telangana, Hyderabad": country first, city last
        parts = [p.strip() for p in location.split(",")]
        name = parts[-1] if len(parts) >= 3 else None
    else:
        if " - " in location:  # "USA - Sunnyvale, CA"
            location = location.split(" - ")[-1]
        name = location.split(",")[0].strip()
    if not name or NOT_A_CITY.search(name):
        return None
    name = "".join(c for c in unicodedata.normalize("NFKD", name) if not unicodedata.combining(c))
    if name.lower() in COUNTRY_NAMES:
        return None
    return CITY_ALIASES.get(name.lower(), name)


def places(locations: list[str], countries: list[str], platform: str) -> list[str]:
    """'Country:City' pairs for the location filter, e.g. ['RO:Bucharest', 'RO:Iasi']."""
    out = []
    for loc in locations:
        city = city_of(loc, platform)
        country = (countries_in(loc) or (countries if len(countries) == 1 else []))[:1]
        if city and country:
            out.append(f"{country[0]}:{city}")
    return list(dict.fromkeys(out))
