import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The job search is paused (archive/jobs/, including its own next.config.ts). Old links to the visualizer land on /.
  redirects: async () => [{ source: "/visualize", destination: "/", permanent: false }],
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
