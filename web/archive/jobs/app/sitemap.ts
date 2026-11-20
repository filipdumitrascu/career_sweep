import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { SITE_URL } from "@/lib/labels";
import { companyList } from "@/lib/pages";

// Main pages and company pages. Job pages are in /jobs/sitemap/N.xml (see robots.ts).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection(); // read the database when Google asks, never while building the site
  const companies = await companyList();
  return [
    { url: SITE_URL, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/apply`, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/visualize`, changeFrequency: "monthly" },
    { url: `${SITE_URL}/companies`, changeFrequency: "daily" },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly" },
    { url: `${SITE_URL}/suggest`, changeFrequency: "monthly" },
    ...companies.map((c) => ({ url: `${SITE_URL}/companies/${c.slug}`, changeFrequency: "daily" as const })),
  ];
}
