import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { jobPath, SITE_URL } from "@/lib/labels";
import { SITEMAP_FILES, sitemapJobs } from "@/lib/pages";

// One file per 20,000 jobs: /jobs/sitemap/0.xml, /jobs/sitemap/1.xml, ... (empty files are harmless)
export async function generateSitemaps() {
  return Array.from({ length: SITEMAP_FILES }, (_, id) => ({ id }));
}

export default async function sitemap({ id }: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  await connection();
  const jobs = await sitemapJobs(Number(await id));
  return jobs.map((j) => ({ url: SITE_URL + jobPath(j), lastModified: j.posted_at ?? undefined }));
}
