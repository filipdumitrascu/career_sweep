"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

const LINKS = [
  ["/apply", "Apply"],
  ["/visualize", "Visualize"],
  ["/companies", "Companies"],
  ["/suggest", "Suggest"],
  ["/about", "About"],
] as const;

// prefetch={false} everywhere: prefetching many links at once once exhausted the database pool.
function Links({ path }: { path: string }) {
  return (
    <nav aria-label="Site" className="flex flex-wrap justify-center gap-0.5 text-sm font-medium sm:gap-1">
      {LINKS.map(([href, label]) => {
        const active = path.startsWith(href);
        return (
          <Link key={href} prefetch={false} href={href} aria-current={active ? "page" : undefined}
            className={`rounded-lg px-2 py-1.5 sm:px-3 ${active ? "bg-hover text-fg" : "text-muted hover:bg-hover hover:text-fg"}`}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function Current() {
  return <Links path={usePathname()} />;
}

// The current page is known only in the browser on dynamic routes (job, company pages), so it streams in.
export function NavLinks() {
  return <Suspense fallback={<Links path="" />}><Current /></Suspense>;
}
