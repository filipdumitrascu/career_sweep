import { Suspense } from "react";
import { Explore } from "./explore";

// The page itself is static (served instantly from the CDN); jobs load from /api/jobs in the browser.
export default function Page() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted">Loading…</div>}>
      <Explore />
    </Suspense>
  );
}
