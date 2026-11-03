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
    "sweden": "SE", "norway": "NO", "denmark": "DK", "iceland": "IS", "turkey": "TR", "türkiye": "TR", "turkiye": "TR", "israel": "IL",
    "united states": "US", "usa": "US", "us": "US", "canada": "CA", "mexico": "MX", "brazil": "BR",
    "argentina": "AR", "chile": "CL", "colombia": "CO", "india": "IN", "china": "CN", "japan": "JP",
    "south korea": "KR", "korea": "KR", "australia": "AU", "new zealand": "NZ",
    "united arab emirates": "AE", "uae": "AE", "saudi arabia": "SA", "south africa": "ZA",
    "egypt": "EG", "nigeria": "NG", "kenya": "KE", "indonesia": "ID", "malaysia": "MY", "philippines": "PH",
    "thailand": "TH", "vietnam": "VN", "viet nam": "VN", "taiwan": "TW", "costa rica": "CR",
    # "georgia" left out on purpose: it is also a US state
    "armenia": "AM", "azerbaijan": "AZ", "belarus": "BY", "kazakhstan": "KZ", "kyrgyzstan": "KG", "uzbekistan": "UZ",
    "montenegro": "ME", "north macedonia": "MK", "albania": "AL", "bosnia and herzegovina": "BA", "qatar": "QA",
    "ecuador": "EC", "peru": "PE", "uruguay": "UY", "pakistan": "PK", "sri lanka": "LK",
}
CITY_HINTS = {
    "bucharest": "RO", "bucuresti": "RO", "cluj": "RO", "iasi": "RO", "timisoara": "RO", "brasov": "RO",
    "london": "GB", "dublin": "IE", "dubai": "AE", "hong kong": "HK", "singapore": "SG",
    "new york": "US", "san francisco": "US", "seattle": "US", "toronto": "CA", "paris": "FR", "berlin": "DE",
    "munich": "DE", "amsterdam": "NL", "madrid": "ES", "barcelona": "ES", "warsaw": "PL", "tokyo": "JP",
    "nyc": "US", "sf": "US", "chicago": "US", "atlanta": "US", "sea": "US", "chi": "US", "atl": "US", "dc": "US",
    "bengaluru": "IN", "bangalore": "IN", "hyderabad": "IN", "sydney": "AU", "melbourne": "AU", "cdmx": "MX",
    "helsinki": "FI", "lisbon": "PT", "zurich": "CH", "stockholm": "SE", "copenhagen": "DK", "vienna": "AT",
    "brussels": "BE", "milan": "IT", "prague": "CZ", "budapest": "HU", "krakow": "PL", "hamburg": "DE", "sofia": "BG",
}
COUNTRIES = {**COUNTRY_NAMES, **CITY_HINTS}
_PATTERN = re.compile(r"\b(" + "|".join(sorted(map(re.escape, COUNTRIES), key=len, reverse=True)) + r")\b", re.I)


def countries_in(text: str) -> list[str]:
    """ISO-2 codes of every country mentioned in a free-text location, in order, no duplicates."""
    return list(dict.fromkeys(COUNTRIES[m.lower()] for m in _PATTERN.findall(text or "")))


CITY_ALIASES = {"bucuresti": "Bucharest", "cluj": "Cluj-Napoca", "munchen": "Munich", "bangalore": "Bengaluru", "nyc": "New York",
                "new york city": "New York", "sf": "San Francisco"}
# Regions that some sites put before the city ("US, Oregon, Hillsboro"): never a city themselves.
REGIONS = {r.lower() for r in """Alabama Alaska Arizona Arkansas California Colorado Connecticut Delaware Florida Georgia Hawaii Idaho
Illinois Indiana Iowa Kansas Kentucky Louisiana Maine Maryland Massachusetts Michigan Minnesota Mississippi Missouri Montana
Nebraska Nevada Ohio Oklahoma Oregon Pennsylvania Tennessee Texas Utah Vermont Virginia Washington Wisconsin Wyoming""".split()} | {
    "new hampshire", "new jersey", "new mexico", "north carolina", "north dakota", "rhode island", "south carolina",
    "south dakota", "west virginia", "karnataka", "telangana", "maharashtra", "tamil nadu", "uttar pradesh", "haryana",
    "ontario", "quebec", "british columbia", "alberta", "bavaria", "bayern", "england", "scotland", "wales"}
NOT_A_CITY = re.compile(r"remote|multiple|anywhere|various|hybrid|virtual|location|headquarters|^n/?a$", re.I)


def city_of(location: str) -> str | None:
    """'Iași, IS, Romania' -> 'Iasi'; None when the location names no city ('Remote', 'Romania', 'RO')."""
    # The city is the first part that isn't a country or a code: "USA - Sunnyvale, CA", "Bucharest - Iuliu Maniu
    # Boulevard", "United Kingdom, Edinburgh, SC". Digits mean a building or street, not a city.
    parts = [p.strip() for chunk in location.split(" - ") for p in chunk.split(",")]
    name = next((p for p in parts if p and p.lower() not in COUNTRY_NAMES and p.lower() not in REGIONS
                 and not re.fullmatch(r"[A-Z]{2}", p)), None)
    if not name or NOT_A_CITY.search(name) or re.search(r"\d", name):
        return None
    name = "".join(c for c in unicodedata.normalize("NFKD", name) if not unicodedata.combining(c))
    if name.isupper():  # "HYDERABAD", "BUCURESTI"
        name = name.title()
    return CITY_ALIASES.get(name.lower(), name)


def places(locations: list[str], countries: list[str]) -> list[str]:
    """'Country:City' pairs for the location filter, e.g. ['RO:Bucharest', 'RO:Iasi']."""
    out = []
    for loc in locations:
        city = city_of(loc)
        code = loc.rsplit(",", 1)[-1].strip()  # "Hyderabad, TS, IN" ends with the country code
        country = [code] if code in countries else (countries_in(loc) or (countries if len(countries) == 1 else []))[:1]
        if city and country:
            out.append(f"{country[0]}:{city}")
    return list(dict.fromkeys(out))
