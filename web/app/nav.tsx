import Link from "next/link";

// prefetch={false} everywhere: prefetching many links at once once exhausted the database pool.
export function Brand() {
  return (
    <Link prefetch={false} href="/" className="shrink-0 text-2xl font-bold tracking-tight">
      Career<span className="text-accent">Sweep</span>
    </Link>
  );
}

export function NavLinks() {
  return (
    <nav aria-label="Site" className="flex shrink-0 gap-4 text-sm text-muted">
      <Link prefetch={false} href="/companies" className="hover:text-fg">Companies</Link>
      <Link prefetch={false} href="/suggest" className="hover:text-fg">Suggest<span className="hidden sm:inline"> a company</span></Link>
      <Link prefetch={false} href="/about" className="hover:text-fg">About</Link>
    </nav>
  );
}

// Header and width for every page except Explore (which adds the search bar).
export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5">
          <Brand />
          <NavLinks />
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-6">{children}</main>
    </>
  );
}
