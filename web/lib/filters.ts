// Filter definitions shared by the browser (URL <-> filters) and the API (filters -> SQL).

export const PAGE_SIZE = 30;

export type Params = Record<string, string | string[] | undefined>;

export type Filters = {
  q: string;
  loc: string[]; // "RO" (country) or "RO:Bucharest" (city)
  company: string[];
  level: string[];
  family: string[];
  mode: string[];
  type: string[];
  degree: string; // the user's degree: show jobs requiring at most this
  posted: string; // posted within N days
  sort: "new" | "old";
  page: number;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v ?? "").trim();
const list = (v: string | string[] | undefined) => one(v).split(",").filter(Boolean).slice(0, 30);

export function parseFilters(p: Params): Filters {
  const page = Number(one(p.page));
  return {
    q: one(p.q).slice(0, 200),
    loc: list(p.loc).filter((t) => /^[A-Z]{2}(:.{1,80})?$/.test(t)),
    company: list(p.company),
    level: list(p.level),
    family: list(p.family),
    mode: list(p.mode),
    type: list(p.type),
    degree: one(p.degree),
    posted: one(p.posted),
    sort: one(p.sort) === "old" ? "old" : "new",
    page: Number.isInteger(page) && page > 1 && page < 1000 ? page : 1,
  };
}

// Canonical query string (fixed key order, sorted lists, defaults omitted), so the same search always has
// the same URL and shares one entry in Vercel's CDN cache.
export function toQuery(f: Filters): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) {
    const s = Array.isArray(v) ? [...v].sort().join(",") : String(v);
    if (s && !(k === "sort" && s === "new") && !(k === "page" && s === "1")) p.set(k, s);
  }
  return p.toString();
}

export const emptyFilters = parseFilters({});

// "Iași" -> "iasi", same as fold() in scraper/normalize.py
export const fold = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();

export type JobRow = {
  id: string;
  title: string;
  locations: string[];
  posted_at: string | null; // null when the company doesn't state a posting date
  seniority: string | null;
  work_mode: string | null;
  office_days: number | null;
  employment_type: string | null;
  company: string;
  company_slug: string;
  domain: string | null;
  salary_min: string | null; // numeric columns arrive as strings
  salary_max: string | null;
  salary_currency: string | null;
  salary_period: string | null;
};

export type JobDetail = JobRow & {
  url: string;
  countries: string[];
  places: string[]; // "RO:Bucharest"
  role_family: string;
  degree: string | null;
  years_min: number | null;
  skills: string[];
};

export type Company = { slug: string; name: string; domain: string | null };
// Job counts rank location suggestions; the list is sorted by jobs, most first.
export type Facets = { companies: Company[]; countries: { code: string; jobs: number }[]; places: { place: string; jobs: number }[] };
