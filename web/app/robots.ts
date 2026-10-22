import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/labels";
import { SITEMAP_FILES } from "@/lib/pages";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: [`${SITE_URL}/sitemap.xml`, ...Array.from({ length: SITEMAP_FILES }, (_, i) => `${SITE_URL}/jobs/sitemap/${i}.xml`)],
  };
}
