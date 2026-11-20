import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/labels";
import { SITEMAP_FILES } from "@/lib/pages";

// Crawlers that bring no visitors (AI training, SEO tools). Every job page they read runs a function, and the free
// plan's CPU time is small. Search engines (Google, Bing, DuckDuckGo, Apple) and AI search (OAI-SearchBot) stay allowed.
const NO_VISITORS = [
  "GPTBot", "ClaudeBot", "anthropic-ai", "CCBot", "Bytespider", "Amazonbot", "meta-externalagent", "cohere-ai",
  "Diffbot", "ImagesiftBot", "Timpibot", "omgili", "PetalBot",
  "AhrefsBot", "SemrushBot", "MJ12bot", "DotBot", "DataForSeoBot", "BLEXBot", "Barkrowler", "SeekportBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: "/api/" },
      { userAgent: NO_VISITORS, disallow: "/" },
    ],
    sitemap: [`${SITE_URL}/sitemap.xml`, ...Array.from({ length: SITEMAP_FILES }, (_, i) => `${SITE_URL}/jobs/sitemap/${i}.xml`)],
  };
}
