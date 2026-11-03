import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
