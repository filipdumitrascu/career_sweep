import Link from "next/link";
import { NavLinks } from "./nav-links";

// prefetch={false} everywhere: prefetching many links at once once exhausted the database pool.
export function Brand() {
  return (
    <Link prefetch={false} href="/" className="shrink-0 text-2xl font-bold tracking-tight md:justify-self-start">
      Career<span className="text-accent">Sweep</span>
    </Link>
  );
}

// Logo on the left, page links in the center, an optional right part (Explore's search bar).
export function SiteHeader({ wide, children }: { wide?: boolean; children?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-line bg-bg/90 backdrop-blur">
      <div className={`mx-auto flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4 py-2.5 md:grid md:grid-cols-[1fr_auto_1fr] ${wide ? "max-w-[1500px]" : "max-w-4xl"}`}>
        <Brand />
        <NavLinks />
        {children}
      </div>
    </header>
  );
}

// Header and width for every page except Explore and Visualize.
export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 py-6">{children}</main>
    </>
  );
}
