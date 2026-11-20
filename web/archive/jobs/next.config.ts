import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Sitemaps (up to 3 MB each) are rebuilt from the database on every request: keep them a day in Vercel's CDN,
  // so crawlers re-reading them cost no function time. Jobs change once a day anyway.
  headers: async () =>
    ["/sitemap.xml", "/jobs/sitemap/:id"].map((source) => ({
      source, headers: [{ key: "Vercel-CDN-Cache-Control", value: "max-age=86400, stale-while-revalidate=86400" }],
    })),
  // The job search moved from / to /apply: old shared links (/?q=java…) keep working. The query string is passed through.
  redirects: async () =>
    ["q", "loc", "company", "level", "family", "mode", "type", "degree", "posted", "sort", "page", "job"].map((key) => ({
      source: "/", has: [{ type: "query" as const, key }], destination: "/apply", permanent: true,
    })),
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
