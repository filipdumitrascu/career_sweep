import { cacheLife } from "next/cache";
import { sql } from "./db";
import type { Company, JobRow } from "./filters";
import { getJob } from "./jobs";

// Reads for the server-rendered pages (job, company, companies). 'use cache' keeps each answer in memory,
// so search engines crawling thousands of pages don't turn into thousands of queries. Data changes daily.

export async function jobPage(id: string) {
  "use cache";
  cacheLife("days");
  return getJob(id);
}

export type CompanyStats = Company & { jobs: number };

export async function companyList() {
  "use cache";
  cacheLife("hours");
  return [...await sql<CompanyStats[]>`
    select c.slug, c.name, c.domain, count(j.id)::int as jobs
    from companies c left join jobs j on j.company_id = c.id
    group by c.id order by c.name`];
}

export async function companyPage(slug: string) {
  "use cache";
  cacheLife("hours");
  const [company] = await sql<CompanyStats[]>`
    select c.slug, c.name, c.domain, (select count(*)::int from jobs where company_id = c.id) as jobs
    from companies c where c.slug = ${slug}`;
  if (!company) return null;
  const [offices, countries, recent] = await Promise.all([
    sql<{ place: string; jobs: number }[]>`
      select place, count(*)::int as jobs from jobs j join companies c on c.id = j.company_id, unnest(j.places) place
      where c.slug = ${slug} group by place order by jobs desc, place`,
    sql<{ code: string; jobs: number }[]>`
      select code, count(*)::int as jobs from jobs j join companies c on c.id = j.company_id, unnest(j.countries) code
      where c.slug = ${slug} group by code order by jobs desc, code`,
    sql<JobRow[]>`
      select j.id, j.title, j.locations, j.posted_at, j.seniority, j.work_mode, j.office_days, j.employment_type,
             j.salary_min, j.salary_max, j.salary_currency, j.salary_period, c.name as company, c.slug as company_slug, c.domain
      from jobs j join companies c on c.id = j.company_id
      where c.slug = ${slug} order by j.posted_at desc nulls last, j.id limit 50`,
  ]);
  return { company, offices: [...offices], countries: [...countries], recent: [...recent] };
}

// 20,000 addresses ≈ 3 MB per file: under Vercel's 4.5 MB response limit (Google allows 50,000).
export const SITEMAP_SIZE = 20000;
// shortcut: 15 files = room for 300,000 jobs (the free database's limit); add files if the site grows past that
export const SITEMAP_FILES = 15;

export async function sitemapJobs(chunk: number) {
  return sql<{ id: string; title: string; posted_at: Date | null }[]>`
    select id, title, posted_at from jobs order by id limit ${SITEMAP_SIZE} offset ${chunk * SITEMAP_SIZE}`;
}
