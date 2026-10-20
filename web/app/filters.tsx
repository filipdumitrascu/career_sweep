"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import type { Filters } from "@/lib/jobs";
import { DEGREES, FAMILIES, LEVELS, logoUrl, MODES, TYPES } from "@/lib/labels";

type Company = { slug: string; name: string; domain: string | null; jobs: number };
type Country = { code: string; name: string; jobs: number }; // name computed on the server so it matches after hydration

// Filters live in the URL, so every search is shareable and survives reloads.
function useFilterUrl(filters: Filters) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (changes: Record<string, string | string[]>) => {
    const p = new URLSearchParams();
    const all = { ...filters, ...changes, page: "", job: "" };
    for (const [k, v] of Object.entries(all)) {
      const s = Array.isArray(v) ? v.join(",") : String(v);
      if (s && !(k === "sort" && s === "new")) p.set(k, s);
    }
    start(() => router.replace(p.size ? `/?${p}` : "/", { scroll: false }));
  };
  return { set, pending };
}

export function SearchBar({ filters }: { filters: Filters }) {
  const { set, pending } = useFilterUrl(filters);
  const [q, setQ] = useState(filters.q);
  const [urlQ, setUrlQ] = useState(filters.q);
  if (filters.q !== urlQ) {
    // the URL changed from outside (e.g. "Clear all"): React's "adjust state on prop change" pattern
    setUrlQ(filters.q);
    if (!filters.q) setQ("");
  }
  useEffect(() => {
    if (q === filters.q) return; // already searched (or first render)
    const t = setTimeout(() => set({ q }), 350);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="order-last flex basis-full items-center gap-2 sm:order-none sm:flex-1 sm:basis-auto">
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search title, skill or company… (e.g. python, embedded, data engineer)"
        aria-label="Search jobs"
        className="w-full min-w-0 rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
      />
      <select
        value={filters.sort}
        onChange={(e) => set({ sort: e.target.value })}
        aria-label="Sort"
        className="rounded-lg border border-line bg-surface px-2 py-2 text-sm"
      >
        <option value="new">Newest first</option>
        <option value="old">Oldest first</option>
      </select>
      <span className={`h-2 w-2 shrink-0 rounded-full bg-accent ${pending ? "animate-pulse" : "invisible"}`} />
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-t border-line py-3">
      <legend className="float-left mb-2 w-full text-xs font-semibold uppercase tracking-wide text-muted">{title}</legend>
      <div className="clear-both">{children}</div>
    </fieldset>
  );
}

function Checks({ options, value, onChange }: { options: Record<string, string>; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {Object.entries(options).map(([k, label]) => {
        const on = value.includes(k);
        return (
          <button
            key={k}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((x) => x !== k) : [...value, k])}
            className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
              on ? "border-accent bg-accent text-white" : "border-line hover:border-muted"
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-sm">
      {options.map(([v, l]) => (
        <option key={v} value={v}>{l}</option>
      ))}
    </select>
  );
}

function CompanyPicker({ companies, value, onChange }: { companies: Company[]; value: string[]; onChange: (v: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const shown = companies.filter((c) => c.name.toLowerCase().includes(text.toLowerCase()));
  const toggle = (slug: string) => onChange(value.includes(slug) ? value.filter((s) => s !== slug) : [...value, slug]);

  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onFocus={() => setOpen(true)}
        placeholder="Search companies…"
        aria-label="Search companies"
        className="w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-sm outline-none focus:border-accent"
      />
      {open && (
        <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-line bg-surface py-1 shadow-lg">
          {shown.map((c) => (
            <li key={c.slug}>
              <button type="button" onClick={() => toggle(c.slug)} className="flex w-full items-center gap-2 px-2 py-1.5 text-left text-sm hover:bg-hover">
                <input type="checkbox" readOnly checked={value.includes(c.slug)} tabIndex={-1} className="accent-accent" />
                <Logo domain={c.domain} size={18} />
                <span className="flex-1 truncate">{c.name}</span>
                <span className="text-xs text-muted">{c.jobs}</span>
              </button>
            </li>
          ))}
          {!shown.length && <li className="px-2 py-1.5 text-sm text-muted">No company found</li>}
        </ul>
      )}
      {value.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {value.map((slug) => (
            <button key={slug} type="button" onClick={() => toggle(slug)} className="rounded-full bg-hover px-2 py-0.5 text-xs" aria-label={`Remove ${slug}`}>
              {companies.find((c) => c.slug === slug)?.name ?? slug} ✕
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Logo({ domain, size = 32 }: { domain: string | null; size?: number }) {
  const src = logoUrl(domain);
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={size} height={size} style={{ width: size, height: size }} className="shrink-0 self-start rounded bg-white object-contain" loading="lazy" />
  ) : (
    <span style={{ width: size, height: size }} className="shrink-0 rounded bg-hover" />
  );
}

export function FilterPanel({ filters, companies, countries }: { filters: Filters; companies: Company[]; countries: Country[] }) {
  const { set } = useFilterUrl(filters);
  const [open, setOpen] = useState(false);
  const active = [filters.q, filters.country, filters.loc, filters.days, filters.degree, filters.exp, filters.posted].filter(Boolean).length +
    filters.company.length + filters.level.length + filters.family.length + filters.mode.length + filters.type.length;

  return (
    <aside className="lg:sticky lg:top-[57px] lg:max-h-[calc(100dvh-57px)] lg:overflow-y-auto lg:pr-2">
      <div className="flex items-center justify-between py-3">
        <button type="button" onClick={() => setOpen(!open)} className="text-sm font-semibold lg:pointer-events-none" aria-expanded={open}>
          Filters {active > 0 && <span className="ml-1 rounded-full bg-accent px-1.5 text-xs text-white">{active}</span>}
          <span className="lg:hidden"> {open ? "▴" : "▾"}</span>
        </button>
        {active > 0 && (
          <Link prefetch={false} href="/" scroll={false} className="text-xs text-muted hover:text-accent">Clear all</Link>
        )}
      </div>

      <div className={`${open ? "block" : "hidden"} lg:block`}>
        <Group title="Location">
          <div className="space-y-2">
            <Select
              label="Country"
              value={filters.country}
              onChange={(country) => set({ country })}
              options={[["", "All countries"], ...countries.map((c): [string, string] => [c.code, `${c.name} (${c.jobs})`])]}
            />
            <input
              key={filters.loc}
              defaultValue={filters.loc}
              onBlur={(e) => e.target.value !== filters.loc && set({ loc: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && set({ loc: e.currentTarget.value })}
              placeholder="City (e.g. Bucharest, Cluj)"
              aria-label="City"
              className="w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-sm outline-none focus:border-accent"
            />
          </div>
        </Group>

        <Group title="Company">
          <CompanyPicker companies={companies} value={filters.company} onChange={(company) => set({ company })} />
        </Group>

        <Group title="Experience level">
          <Checks options={LEVELS} value={filters.level} onChange={(level) => set({ level })} />
        </Group>

        <Group title="My years of experience">
          <Select
            label="Years of experience"
            value={filters.exp}
            onChange={(exp) => set({ exp })}
            options={[["", "Any"], ...[0, 1, 2, 3, 5, 7, 10].map((y): [string, string] => [String(y), `${y === 0 ? "No experience" : `${y} year${y > 1 ? "s" : ""}`} - hide jobs asking more`])]}
          />
        </Group>

        <Group title="Role">
          <Checks options={FAMILIES} value={filters.family} onChange={(family) => set({ family })} />
        </Group>

        <Group title="Work mode">
          <Checks options={MODES} value={filters.mode} onChange={(mode) => set({ mode })} />
          <div className="mt-2">
            <Select
              label="Office days per week"
              value={filters.days}
              onChange={(days) => set({ days })}
              options={[["", "Any office days"], ["0", "Fully remote"], ...[1, 2, 3, 4].map((d): [string, string] => [String(d), `At most ${d} day${d > 1 ? "s" : ""}/week in office`])]}
            />
          </div>
        </Group>

        <Group title="Employment">
          <Checks options={TYPES} value={filters.type} onChange={(type) => set({ type })} />
        </Group>

        <Group title="My degree">
          <Select
            label="Degree"
            value={filters.degree}
            onChange={(degree) => set({ degree })}
            options={[["", "Any"], ["none", "No degree"], ...Object.entries(DEGREES)]}
          />
        </Group>

        <Group title="Posted">
          <Select
            label="Posted within"
            value={filters.posted}
            onChange={(posted) => set({ posted })}
            options={[["", "Any time"], ["1", "Last 24 hours"], ["3", "Last 3 days"], ["7", "Last week"], ["30", "Last month"]]}
          />
        </Group>
        <p className="pb-6 text-xs text-muted">
          Level, degree, experience and office days are read from the job text. Jobs that don&apos;t state them are kept visible.
        </p>
      </div>
    </aside>
  );
}
