import re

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
