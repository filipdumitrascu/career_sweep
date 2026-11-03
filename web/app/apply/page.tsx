import type { Metadata } from "next";
import { Suspense } from "react";
import { Explore } from "../explore";

export const metadata: Metadata = {
  title: "Search jobs",
  description: "Open jobs from Google, Microsoft, Amazon and more, updated daily, with links to apply on the official site.",
  alternates: { canonical: "/apply" },
};

// The page itself is static (served instantly from the CDN); jobs load from /api/jobs in the browser.
export default function Page() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted">Loading…</div>}>
      <Explore />
    </Suspense>
  );
}
