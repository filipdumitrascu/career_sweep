import Link from "next/link";
import { Suspense } from "react";
import { FilterPanel, Logo, SearchBar } from "./filters";
import { getFacets, getJob, PAGE_SIZE, parseFilters, searchJobs, type JobRow, type Params } from "@/lib/jobs";
import { countryName, DEGREES, FAMILIES, formatDate, LEVELS, MODES, TYPES } from "@/lib/labels";

// prefetch={false} on every link: each job card is a link, and prefetching ~30 of them per page view ran
// ~150 queries at once and exhausted Supabase's free connection pool (requests hung until timeout).
export default function Explore(props: PageProps<"/">) {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted">Loading jobs…</div>}>
      <Results searchParams={props.searchParams} />
    </Suspense>
  );
}

function hrefWith(params: Params, changes: Record<string, string | number | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...changes })) {
    const s = Array.isArray(v) ? v[0] : v;
    if (s !== undefined && s !== "") p.set(k, String(s));
  }
  return p.size ? `/?${p}` : "/";
}

function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-md bg-hover px-1.5 py-0.5 text-xs">{children}</span>;
}

function modeLabel(mode: string | null, days: number | null) {
  if (!mode) return null;
  const label = MODES[mode as keyof typeof MODES];
  return mode === "hybrid" && days ? `${label} · ${days} day${days > 1 ? "s" : ""}/wk` : label;
}

function Tags({ job }: { job: Pick<JobRow, "seniority" | "work_mode" | "office_days" | "employment_type"> }) {
  const tags = [
    job.seniority && LEVELS[job.seniority as keyof typeof LEVELS],
    modeLabel(job.work_mode, job.office_days),
    job.employment_type && TYPES[job.employment_type as keyof typeof TYPES],
  ].filter(Boolean);
  return <>{tags.map((t) => <Chip key={t}>{t}</Chip>)}</>;
}

async function Results({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const filters = parseFilters(params);
  const jobId = typeof params.job === "string" ? params.job : "";
  const [{ rows, total }, facets, job] = await Promise.all([searchJobs(filters), getFacets(), jobId ? getJob(jobId) : null]);
  const pages = Math.ceil(total / PAGE_SIZE);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
          <Link prefetch={false} href="/" className="shrink-0 text-lg font-bold tracking-tight">
            Career<span className="text-accent">Sweep</span>
          </Link>
          <SearchBar filters={filters} />
        </div>
      </header>

      <main className="mx-auto grid max-w-[1500px] gap-x-6 px-4 lg:grid-cols-[270px_minmax(0,1fr)_minmax(0,1.1fr)]">
        <FilterPanel filters={filters} companies={facets.companies} countries={facets.countries.map((c) => ({ ...c, name: countryName(c.code) }))} />

        <section aria-label="Jobs" className="min-w-0 py-3">
          <p className="mb-2 text-sm text-muted">{total.toLocaleString("en")} open jobs</p>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {rows.map((r) => (
              <li key={r.id}>
                <Link prefetch={false}
                  href={hrefWith(params, { job: r.id })}
                  scroll={false}
                  className={`flex gap-3 p-3 hover:bg-hover ${r.id === jobId ? "bg-hover" : ""}`}
                >
                  <Logo domain={r.domain} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="truncate font-medium">{r.title}</h2>
                      <time className="shrink-0 text-xs text-muted" dateTime={r.posted_at.toISOString()}>{formatDate(r.posted_at)}</time>
                    </div>
                    <p className="truncate text-sm text-muted">
                      {r.company} · {r.locations[0] ?? "Location not stated"}
                      {r.locations.length > 1 && ` +${r.locations.length - 1}`}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1"><Tags job={r} /></div>
                  </div>
                </Link>
              </li>
            ))}
            {!rows.length && <li className="p-8 text-center text-sm text-muted">No jobs match these filters.</li>}
          </ul>
          {pages > 1 && (
            <nav className="flex items-center justify-between py-4 text-sm" aria-label="Pages">
              {filters.page > 1 ? <Link prefetch={false} href={hrefWith(params, { page: filters.page - 1, job: undefined })}>← Previous</Link> : <span />}
              <span className="text-muted">Page {filters.page} of {pages}</span>
              {filters.page < pages ? <Link prefetch={false} href={hrefWith(params, { page: filters.page + 1, job: undefined })}>Next →</Link> : <span />}
            </nav>
          )}
        </section>

        <section aria-label="Job details" className={job ? "fixed inset-0 z-40 overflow-y-auto bg-bg p-4 lg:static lg:z-auto lg:overflow-visible lg:p-0 lg:py-3" : "hidden lg:block lg:py-3"}>
          {job ? (
            <article className="rounded-xl border border-line p-5 lg:sticky lg:top-[69px] lg:max-h-[calc(100dvh-81px)] lg:overflow-y-auto">
              <Link prefetch={false} href={hrefWith(params, { job: undefined })} scroll={false} className="mb-3 inline-block text-sm text-muted lg:hidden">
                ← Back to jobs
              </Link>
              <div className="flex items-center gap-3">
                <Logo domain={job.domain} size={44} />
                <div>
                  <h1 className="text-xl font-semibold leading-tight">{job.title}</h1>
                  <p className="text-sm text-muted">{job.company}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1"><Tags job={job} /></div>
              <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                <dt className="text-muted">Posted</dt><dd>{formatDate(job.posted_at)}</dd>
                <dt className="text-muted">Location</dt>
                <dd>{job.locations.join(" · ") || job.countries.map(countryName).join(", ") || "Not stated"}</dd>
                <dt className="text-muted">Role</dt><dd>{FAMILIES[job.role_family as keyof typeof FAMILIES]}</dd>
                {job.years_min !== null && (<><dt className="text-muted">Experience</dt><dd>{job.years_min}+ years</dd></>)}
                {job.degree && (<><dt className="text-muted">Degree</dt><dd>{DEGREES[job.degree as keyof typeof DEGREES]}</dd></>)}
                {job.skills.length > 0 && (<><dt className="text-muted">Skills</dt><dd className="flex flex-wrap gap-1">{job.skills.map((s) => <Chip key={s}>{s}</Chip>)}</dd></>)}
              </dl>
              <a
                href={job.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 block rounded-lg bg-accent px-4 py-2.5 text-center font-medium text-white hover:opacity-90"
              >
                Apply on {job.company}&apos;s site ↗
              </a>
              <p className="mt-3 text-center text-xs text-muted">The full description is on {job.company}&apos;s site.</p>
            </article>
          ) : (
            <div className="rounded-xl border border-dashed border-line p-10 text-center text-sm text-muted">Select a job to see details</div>
          )}
        </section>
      </main>
    </>
  );
}
