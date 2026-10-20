// Continent of each country (ISO-2 codes). Turkey, Cyprus and Russia are listed under Europe, as most job sites do.
const CODES = {
  europe: "AD AL AT BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GI GR HR HU IE IS IT LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SK SM TR UA VA XK",
  "north-america": "AG BB BS BZ CA CR CU DM DO GD GT HN HT JM KN LC MX NI PA PR SV TT US VC",
  "south-america": "AR BO BR CL CO EC GY PE PY SR UY VE",
  asia: "AE AF AM AZ BD BH BN BT CN GE HK ID IL IN IQ IR JO JP KG KH KR KW KZ LA LB LK MM MN MO MV MY NP OM PH PK PS QA SA SG SY TH TJ TL TM TW UZ VN YE",
  africa: "AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RW SC SD SL SN SO SS ST SZ TD TG TN TZ UG ZA ZM ZW",
  oceania: "AU FJ NZ PG SB TO VU WS",
};

export const CONTINENTS: Record<string, { name: string; codes: string[] }> = {
  europe: { name: "Europe", codes: CODES.europe.split(" ") },
  "north-america": { name: "North America", codes: CODES["north-america"].split(" ") },
  "south-america": { name: "South America", codes: CODES["south-america"].split(" ") },
  asia: { name: "Asia", codes: CODES.asia.split(" ") },
  africa: { name: "Africa", codes: CODES.africa.split(" ") },
  oceania: { name: "Oceania", codes: CODES.oceania.split(" ") },
};

// Location tokens -> countries to match (from continents and countries) and exact cities.
export function splitLocations(tokens: string[]) {
  const countries = new Set<string>();
  const cities: string[] = [];
  for (const t of tokens) {
    if (t.includes(":")) cities.push(t);
    else if (t.length === 2) countries.add(t);
    else CONTINENTS[t]?.codes.forEach((c) => countries.add(c));
  }
  return { countries: [...countries], cities };
}
