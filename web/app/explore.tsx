"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { FilterPanel, Logo, SearchBar } from "./filters";
import { JobDetails, Tags } from "./job-bits";
import { Brand, NavLinks } from "./nav";
import { PAGE_SIZE, parseFilters, toQuery, type Facets, type Filters, type JobDetail, type JobRow } from "@/lib/filters";
import { formatDate, formatSalary, jobPath } from "@/lib/labels";

// Fetch JSON for `url`, waiting `delay` ms first. A newer url cancels the older request, so 10 quick filter
// clicks cost one request. The previous data stays on screen (dimmed) while the new one loads.
function useJSON<T>(url: string | null, delay = 0) {
  const [state, setState] = useState<{ url: string; data?: T; failed?: boolean } | null>(null);
  useEffect(() => {
    if (!url) return;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(url, { signal: ctl.signal })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((data: T) => setState({ url, data }))
        .catch(() => !ctl.signal.aborted && setState((s) => ({ url, data: s?.data, failed: true })));
    }, delay);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [url, delay]);
  return { data: url ? state?.data : undefined, loading: !!url && state?.url !== url, failed: state?.url === url && state.failed };
}

export function Explore() {
  const params = useSearchParams();
  const filters = useMemo(() => parseFilters(Object.fromEntries(params)), [params]);
  const query = toQuery(filters);
  const jobId = params.get("job") ?? "";

  const results = useJSON<{ rows: JobRow[]; total: number }>(`/api/jobs?${query}`, 150);
  const facets = useJSON<Facets>("/api/facets");
  const job = useJSON<JobDetail>(jobId ? `/api/jobs/${jobId}` : null);

  // Filters live in the URL (shareable, survive reloads), updated without a page load.
  const go = (f: Filters, id: string, push = false) => {
    const p = new URLSearchParams(toQuery(f));
    if (id) p.set("job", id);
    window.history[push ? "pushState" : "replaceState"](null, "", p.size ? `/?${p}` : "/");
  };
  const set = (changes: Partial<Filters>) => go({ ...filters, page: 1, ...changes }, "");
  const openJob = (id: string) => go(filters, id, !!id);

  const rows = results.data?.rows ?? [];
  const total = results.data?.total ?? 0;
  const pages = Math.ceil(total / PAGE_SIZE);
  const detail = job.data;

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
          <Brand />
          <SearchBar value={filters.q} sort={filters.sort} set={set} loading={results.loading} />
          <NavLinks />
        </div>
      </header>

      <main className="mx-auto grid max-w-[1500px] gap-x-6 px-4 lg:grid-cols-[270px_minmax(0,1fr)_minmax(0,1.1fr)]">
        <FilterPanel filters={filters} set={set} facets={facets.data} />

        <section aria-label="Jobs" className="min-w-0 py-3">
          <p className="mb-2 text-sm text-muted">
            {results.failed ? "Couldn't load jobs. Change a filter or reload to try again." : results.data ? `${total.toLocaleString("en")} open jobs` : "Loading jobs…"}
          </p>
          <ul className={`divide-y divide-line rounded-xl border border-line transition-opacity ${results.loading && results.data ? "opacity-50" : ""}`}>
            {rows.map((r) => (
              <li key={r.id}>
                {/* a real link (search engines follow it, Ctrl+click opens the job page); a plain click opens the side panel */}
                <a href={jobPath(r)} onClick={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); openJob(r.id); }}
                  className={`flex w-full gap-3 p-3 text-left hover:bg-hover ${r.id === jobId ? "bg-hover" : ""}`}>
                  <Logo domain={r.domain} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h2 className="truncate font-medium">{r.title}</h2>
                      {r.posted_at && <time className="shrink-0 text-xs text-muted" dateTime={r.posted_at}>{formatDate(r.posted_at)}</time>}
                    </div>
                    <p className="truncate text-sm text-muted">
                      {r.company} · {r.locations[0] ?? "Location not stated"}
                      {r.locations.length > 1 && ` +${r.locations.length - 1}`}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1 empty:hidden"><Tags job={r} /></div>
                    <p className="mt-1.5 text-sm">{formatSalary(r) ?? <span className="text-muted">Salary not listed</span>}</p>
                  </div>
                </a>
              </li>
            ))}
            {results.data && !rows.length && <li className="p-8 text-center text-sm text-muted">No jobs match these filters.</li>}
            {!results.data && Array.from({ length: 8 }, (_, i) => <li key={i} className="h-[88px] animate-pulse bg-hover/40" />)}
          </ul>
          {pages > 1 && (
            <nav className="flex items-center justify-between py-4 text-sm" aria-label="Pages">
              {filters.page > 1 ? <button type="button" onClick={() => set({ page: filters.page - 1 })}>← Previous</button> : <span />}
              <span className="text-muted">Page {filters.page} of {pages}</span>
              {filters.page < pages ? <button type="button" onClick={() => set({ page: filters.page + 1 })}>Next →</button> : <span />}
            </nav>
          )}
        </section>

        <section aria-label="Job details" className={jobId ? "fixed inset-0 z-40 overflow-y-auto bg-bg p-4 lg:static lg:z-auto lg:overflow-visible lg:p-0 lg:py-3" : "hidden lg:block lg:py-3"}>
          {jobId ? (
            <article className={`rounded-xl border border-line p-5 transition-opacity lg:sticky lg:top-[69px] lg:max-h-[calc(100dvh-81px)] lg:overflow-y-auto ${job.loading ? "opacity-50" : ""}`}>
              <button type="button" onClick={() => openJob("")} className="mb-3 text-sm text-muted lg:hidden">← Back to jobs</button>
              {job.failed && <p className="text-sm text-muted">This job is no longer available.</p>}
              {detail && (
                <>
                  <JobDetails job={detail} />
                  <p className="mt-1 text-center text-xs"><a href={jobPath(detail)} className="text-muted underline">Link to this job</a></p>
                </>
              )}
            </article>
          ) : (
            <div className="rounded-xl border border-dashed border-line p-10 text-center text-sm text-muted">Select a job to see details</div>
          )}
        </section>
      </main>
    </>
  );
}
