import type { MetadataRoute } from "next";

// Private site: no crawler reads anything.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
