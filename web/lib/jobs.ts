import { sql } from "./db";
import { fold, PAGE_SIZE, type Company, type Facets, type Filters, type JobDetail, type JobRow } from "./filters";
import { DEGREES } from "./labels";

// Data changes once a day (the daily scan), so Vercel's CDN may answer a repeated request for an hour
// without running any code or query; browsers keep it for a minute.
export const CACHE_HEADERS = {
  "Cache-Control": "public, max-age=60",
  "Vercel-CDN-Cache-Control": "max-age=3600, stale-while-revalidate=86400",
};

function where(f: Filters) {
  const w = [sql`true`];
  // Every word must appear in title, skills or company; search_text is pre-folded and trigram-indexed.
  for (const word of fold(f.q).split(/\s+/).filter(Boolean).slice(0, 8))
    w.push(sql`j.search_text like ${"%" + word.replace(/[\\%_]/g, "\\$&") + "%"}`);
  const cities = f.loc.filter((t) => t.includes(":"));
  const countries = f.loc.filter((t) => !t.includes(":"));
  const cityCountries = [...new Set(cities.map((t) => t.slice(0, 2)))];
  const loc = [
    countries.length && sql`j.countries && ${countries}`, // && (overlap) uses the GIN index
    cities.length && sql`j.places && ${cities}`,
    // jobs open anywhere in that country ("Multiple Cities, Romania", "ROMANIA") name no city: they match its cities too
    cities.length && sql`(j.places = '{}' and j.countries && ${cityCountries})`,
  ].filter((x) => x !== 0);
  if (loc.length) w.push(sql`(${loc.reduce((a, b) => sql`${a} or ${b}`)})`); // brackets: the other filters are joined with "and"
  if (f.company.length) w.push(sql`c.slug = any(${f.company})`);
  if (f.level.length) w.push(sql`j.seniority = any(${f.level})`);
  if (f.family.length) w.push(sql`j.role_family = any(${f.family})`);
  if (f.mode.length) w.push(sql`j.work_mode = any(${f.mode})`);
  if (f.type.length) w.push(sql`j.employment_type = any(${f.type})`);
  // Jobs that don't state a degree stay visible: hiding them would hide most jobs.
  const degrees = Object.keys(DEGREES);
  if (degrees.includes(f.degree))
    w.push(sql`(j.degree is null or j.degree = any(${degrees.slice(0, degrees.indexOf(f.degree) + 1)}))`);
  if (f.degree === "none") w.push(sql`j.degree is null`);
  const posted = Number(f.posted);
  if (posted > 0 && posted < 1000) w.push(sql`j.posted_at > now() - make_interval(days => ${posted})`);
  return w.reduce((a, b) => sql`${a} and ${b}`);
}

export async function searchJobs(f: Filters) {
  // Separate count: a window count would make Postgres read every match before returning 30.
  const [rows, [{ total }]] = await Promise.all([
    sql<JobRow[]>`
      select j.id, j.title, j.locations, j.posted_at, j.seniority, j.work_mode, j.office_days, j.employment_type,
             j.salary_min, j.salary_max, j.salary_currency, j.salary_period, c.name as company, c.slug as company_slug, c.domain
      from jobs j join companies c on c.id = j.company_id
      where ${where(f)}
      order by j.posted_at ${f.sort === "old" ? sql`asc` : sql`desc`} nulls last, j.id  -- jobs without a date go last
      limit ${PAGE_SIZE} offset ${(f.page - 1) * PAGE_SIZE}`,
    sql<{ total: number }[]>`select count(*)::int as total from jobs j join companies c on c.id = j.company_id where ${where(f)}`,
  ]);
  return { rows, total };
}

export async function getJob(id: string) {
  if (!/^\d{1,18}$/.test(id)) return null;
  const [job] = await sql<JobDetail[]>`
    select j.id, j.title, j.url, j.locations, j.countries, j.places, j.posted_at, j.seniority, j.role_family, j.work_mode,
           j.office_days, j.employment_type, j.degree, j.years_min, j.skills, c.name as company, c.slug as company_slug, c.domain,
           j.salary_min, j.salary_max, j.salary_currency, j.salary_period
    from jobs j join companies c on c.id = j.company_id
    where j.id = ${id}`;
  return job ?? null;
}

export async function getFacets(): Promise<Facets> {
  // location counts (for ranking suggestions) come from materialized views the scanner refreshes after each run
  const [companies, countries, places] = await Promise.all([
    sql<Company[]>`select slug, name, domain from companies order by name`,
    sql<Facets["countries"]>`select code, jobs from country_counts order by jobs desc`,
    // shortcut: every city goes to the browser (~20 bytes each); move city search to the server past ~50k cities
    sql<Facets["places"]>`select place, jobs from place_counts order by jobs desc`,
  ]);
  return { companies, countries, places };
}
