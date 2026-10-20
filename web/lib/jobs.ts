import { sql } from "./db";
import { DEGREES } from "./labels";

export const PAGE_SIZE = 30;

export type Params = Record<string, string | string[] | undefined>;

export type Filters = {
  q: string;
  country: string;
  loc: string;
  company: string[];
  level: string[];
  family: string[];
  mode: string[];
  type: string[];
  days: string; // max office days per week
  degree: string; // the user's degree: show jobs requiring at most this
  exp: string; // the user's years of experience: show jobs requiring at most this
  posted: string; // posted within N days
  sort: "new" | "old";
  page: number;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v ?? "").trim();
const list = (v: string | string[] | undefined) => one(v).split(",").filter(Boolean);
const int = (v: string) => (/^\d{1,3}$/.test(v) ? Number(v) : null);

export function parseFilters(p: Params): Filters {
  return {
    q: one(p.q).slice(0, 200),
    country: one(p.country).toUpperCase().slice(0, 2),
    loc: one(p.loc).slice(0, 100),
    company: list(p.company),
    level: list(p.level),
    family: list(p.family),
    mode: list(p.mode),
    type: list(p.type),
    days: one(p.days),
    degree: one(p.degree),
    exp: one(p.exp),
    posted: one(p.posted),
    sort: one(p.sort) === "old" ? "old" : "new",
    page: Math.max(1, int(one(p.page)) ?? 1),
  };
}

function where(f: Filters) {
  const w = [sql`true`];
  // Every word must appear in title, skills or company; search_text is pre-folded and trigram-indexed.
  for (const word of fold(f.q).split(/\s+/).filter(Boolean).slice(0, 8))
    w.push(sql`j.search_text like ${"%" + word.replace(/[\\%_]/g, "\\$&") + "%"}`);
  if (f.country) w.push(sql`j.countries @> ${[f.country]}`); // @> can use the GIN index, "= any" can't
  if (f.loc) w.push(sql`unaccent(array_to_string(j.locations, ' ')) ilike unaccent(${"%" + f.loc + "%"})`);
  if (f.company.length) w.push(sql`c.slug = any(${f.company})`);
  if (f.level.length) w.push(sql`j.seniority = any(${f.level})`);
  if (f.family.length) w.push(sql`j.role_family = any(${f.family})`);
  if (f.mode.length) w.push(sql`j.work_mode = any(${f.mode})`);
  if (f.type.length) w.push(sql`j.employment_type = any(${f.type})`);
  const days = int(f.days);
  if (days !== null) w.push(sql`(j.office_days <= ${days} or (j.office_days is null and j.work_mode = 'remote'))`);
  // Unknown requirements stay visible: hiding them would hide most jobs.
  const degrees = Object.keys(DEGREES);
  if (degrees.includes(f.degree))
    w.push(sql`(j.degree is null or j.degree = any(${degrees.slice(0, degrees.indexOf(f.degree) + 1)}))`);
  if (f.degree === "none") w.push(sql`j.degree is null`);
  const exp = int(f.exp);
  if (exp !== null) w.push(sql`(j.years_min is null or j.years_min <= ${exp})`);
  const posted = int(f.posted);
  if (posted) w.push(sql`j.posted_at > now() - make_interval(days => ${posted})`);
  return w.reduce((a, b) => sql`${a} and ${b}`);
}

export type JobRow = {
  id: string;
  title: string;
  locations: string[];
  posted_at: Date;
  seniority: string | null;
  work_mode: string | null;
  office_days: number | null;
  employment_type: string | null;
  company: string;
  domain: string | null;
};

// "Iași" -> "iasi", same as fold() in scraper/normalize.py
const fold = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();

export async function searchJobs(f: Filters) {
  // Separate count: a window count would make Postgres read every match before returning 30.
  const [rows, [{ total }]] = await Promise.all([
    sql<JobRow[]>`
      select j.id, j.title, j.locations, j.posted_at, j.seniority, j.work_mode, j.office_days, j.employment_type,
             c.name as company, c.domain
      from jobs j join companies c on c.id = j.company_id
      where ${where(f)}
      order by j.posted_at ${f.sort === "old" ? sql`asc` : sql`desc`}, j.id
      limit ${PAGE_SIZE} offset ${(f.page - 1) * PAGE_SIZE}`,
    sql<{ total: number }[]>`select count(*)::int as total from jobs j join companies c on c.id = j.company_id where ${where(f)}`,
  ]);
  return { rows, total };
}

export type JobDetail = JobRow & {
  url: string;
  countries: string[];
  role_family: string;
  degree: string | null;
  years_min: number | null;
  skills: string[];
  slug: string;
};

export async function getJob(id: string) {
  if (!/^\d{1,18}$/.test(id)) return null;
  const [job] = await sql<JobDetail[]>`
    select j.id, j.title, j.url, j.locations, j.countries, j.posted_at, j.seniority, j.role_family, j.work_mode,
           j.office_days, j.employment_type, j.degree, j.years_min, j.skills,
           c.name as company, c.domain, c.slug
    from jobs j join companies c on c.id = j.company_id
    where j.id = ${id}`;
  return job ?? null;
}

export async function getFacets() {
  const [companies, countries] = await Promise.all([
    // counts come from materialized views the scanner refreshes after each run
    sql<{ slug: string; name: string; domain: string | null; jobs: number }[]>`
      select c.slug, c.name, c.domain, coalesce(cc.jobs, 0) as jobs
      from companies c left join company_counts cc on cc.company_id = c.id order by c.name`,
    sql<{ code: string; jobs: number }[]>`select code, jobs from country_counts order by jobs desc`,
  ]);
  return { companies, countries };
}
