"use client";

import { useEffect, useMemo, useState } from "react";
import { EXPERIENCE, fold, type Facets, type Filters } from "@/lib/filters";
import { CONTINENTS } from "@/lib/geo";
import { countryName, DEGREES, FAMILIES, LEVELS, logoUrl, MODES, TYPES } from "@/lib/labels";

type Set = (changes: Partial<Filters>) => void;

export function Logo({ domain, size = 32 }: { domain: string | null; size?: number }) {
  const src = logoUrl(domain);
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={size} height={size} style={{ width: size, height: size }} className="shrink-0 self-start rounded bg-white object-contain" loading="lazy" />
  ) : (
    <span style={{ width: size, height: size }} className="shrink-0 rounded bg-hover" />
  );
}

export function SearchBar({ value, sort, set, loading }: { value: string; sort: Filters["sort"]; set: Set; loading: boolean }) {
  const [q, setQ] = useState(value);
  const [urlQ, setUrlQ] = useState(value);
  if (value !== urlQ) {
    // the URL changed from outside (e.g. "Clear all"): React's "adjust state on prop change" pattern
    setUrlQ(value);
    setQ(value);
  }
  useEffect(() => {
    if (q === value) return;
    const t = setTimeout(() => set({ q }), 350);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="order-last flex basis-full items-center gap-2 sm:order-none sm:flex-1 sm:basis-auto">
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search jobs by title, skill or company (e.g. nurse, lawyer, python)"
        aria-label="Search jobs"
        className="w-full min-w-0 rounded-lg border border-line bg-surface px-3 py-2 text-sm outline-none focus:border-accent"
      />
      <select value={sort} onChange={(e) => set({ sort: e.target.value as Filters["sort"] })} aria-label="Sort" className="rounded-lg border border-line bg-surface px-2 py-2 text-sm">
        <option value="new">Newest first</option>
        <option value="old">Oldest first</option>
      </select>
      <span className={`h-2 w-2 shrink-0 rounded-full bg-accent ${loading ? "animate-pulse" : "invisible"}`} />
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

function Chips({ options, value, onChange, single }: { options: Record<string, string>; value: string[]; onChange: (v: string[]) => void; single?: boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {Object.entries(options).map(([k, label]) => {
        const on = value.includes(k);
        const next = on ? value.filter((x) => x !== k) : single ? [k] : [...value, k];
        return (
          <button key={k} type="button" aria-pressed={on} onClick={() => onChange(next)}
            className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${on ? "border-accent bg-accent text-white" : "border-line hover:border-muted"}`}>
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
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}

const inputClass = "w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-sm outline-none focus:border-accent";

// A text box that opens a list: type to narrow it, click to (un)select, selections show as removable chips.
function Dropdown({ placeholder, chips, onRemove, children }: {
  placeholder: string; chips: { key: string; label: string }[]; onRemove: (key: string) => void;
  children: (text: string) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  return (
    <div className="relative" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <input value={text} onChange={(e) => setText(e.target.value)} onFocus={() => setOpen(true)} placeholder={placeholder} aria-label={placeholder} className={inputClass} />
      {open && (
        // a pick clears the typed text, so the next search starts fresh; the list stays open for more picks
        <ul onClick={() => setText("")} className="absolute z-20 mt-1 max-h-80 w-full overflow-auto rounded-lg border border-line bg-surface py-1 shadow-lg">
          {children(fold(text.trim()))}
        </ul>
      )}
      {chips.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <button key={c.key} type="button" onClick={() => onRemove(c.key)} className="rounded-full bg-hover px-2 py-0.5 text-xs" aria-label={`Remove ${c.label}`}>
              {c.label} ✕
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Option({ checked, onClick, indent = 0, children }: { checked: boolean; onClick: () => void; indent?: number; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} style={{ paddingLeft: 8 + indent * 18 }} className="flex w-full items-center gap-2 py-1.5 pr-2 text-left text-sm hover:bg-hover">
      <input type="checkbox" readOnly checked={checked} tabIndex={-1} className="accent-accent" />
      {children}
    </button>
  );
}

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
const empty = <li className="px-2 py-1.5 text-sm text-muted">Nothing found</li>;

function MultiSelect({ placeholder, options, value, onChange }: {
  placeholder: string; options: { value: string; label: string; hint?: string | number; domain?: string | null }[];
  value: string[]; onChange: (v: string[]) => void;
}) {
  const label = (v: string) => options.find((o) => o.value === v)?.label ?? v;
  return (
    <Dropdown placeholder={placeholder} chips={value.map((v) => ({ key: v, label: label(v) }))} onRemove={(v) => onChange(toggle(value, v))}>
      {(text) => {
        const shown = options.filter((o) => fold(o.label).includes(text));
        return shown.length ? shown.map((o) => (
          <li key={o.value}>
            <Option checked={value.includes(o.value)} onClick={() => onChange(toggle(value, o.value))}>
              {o.domain !== undefined && <Logo domain={o.domain} size={18} />}
              <span className="flex-1 truncate">{o.label}</span>
              {o.hint !== undefined && <span className="text-xs text-muted">{o.hint}</span>}
            </Option>
          </li>
        )) : empty;
      }}
    </Dropdown>
  );
}

// One search-first box for continents, countries and cities (like LinkedIn/Airbnb): suggestions when empty,
// ranked matches when typing. Scales to any number of cities because only ~10 rows are ever shown.
function LocationPicker({ countries, places, value, onChange }: {
  countries: Facets["countries"]; places: Facets["places"]; value: string[]; onChange: (v: string[]) => void;
}) {
  type Hit = { t: string; name: string; kind: string; jobs: number };
  const all = useMemo<Hit[]>(() => [
    ...Object.entries(CONTINENTS).map(([t, c]) => ({ t, name: c.name, kind: "region", jobs: 1e9 })),
    ...countries.map((c) => ({ t: c.code, name: countryName(c.code), kind: "country", jobs: c.jobs })),
    ...places.map((p) => ({ t: p.place, name: `${p.place.slice(3)}, ${countryName(p.place.slice(0, 2))}`, kind: "city", jobs: p.jobs })),
  ], [countries, places]);

  const label = (t: string) => all.find((h) => h.t === t)?.name ?? t;
  const pick = (t: string) => onChange(toggle(value, t));
  const row = (h: Hit) => (
    <li key={h.t}>
      <Option checked={value.includes(h.t)} onClick={() => pick(h.t)}>
        <span className="flex-1 truncate">{h.name}</span>
        <span className="text-xs text-muted">{h.kind}</span>
      </Option>
    </li>
  );
  const heading = (text: string) => <li key={text} className="px-2 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-muted">{text}</li>;

  return (
    <Dropdown placeholder="City or country, e.g. Bucharest" chips={value.map((t) => ({ key: t, label: label(t) }))} onRemove={pick}>
      {(text) => {
        if (!text) {
          const of = (kind: string, n: number) => all.filter((h) => h.kind === kind).slice(0, n);
          return [heading("Regions"), ...of("region", 6).map(row), heading("Popular countries"), ...of("country", 6).map(row),
            heading("Popular cities"), ...of("city", 6).map(row)];
        }
        // Names starting with the text first (e.g. "bu" -> Bulgaria, Bucharest), then by number of jobs.
        const hits = all
          .map((h) => ({ h, at: fold(h.name).indexOf(text) }))
          .filter((x) => x.at >= 0)
          .sort((a, b) => Number(a.at > 0) - Number(b.at > 0) || b.h.jobs - a.h.jobs)
          .slice(0, 12);
        return hits.length ? hits.map((x) => row(x.h)) : empty;
      }}
    </Dropdown>
  );
}

const ROLE_OPTIONS = Object.entries(FAMILIES).map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));

export function FilterPanel({ filters, set, facets }: { filters: Filters; set: Set; facets: Facets | undefined }) {
  const [open, setOpen] = useState(false);
  const active = [filters.q, filters.exp, filters.degree, filters.posted].filter(Boolean).length +
    filters.loc.length + filters.company.length + filters.level.length + filters.family.length + filters.mode.length + filters.type.length;

  return (
    <aside className="lg:sticky lg:top-[57px] lg:max-h-[calc(100dvh-57px)] lg:overflow-y-auto lg:pr-2">
      <div className="flex items-center justify-between py-3">
        <button type="button" onClick={() => setOpen(!open)} className="text-sm font-semibold lg:pointer-events-none" aria-expanded={open}>
          Filters {active > 0 && <span className="ml-1 rounded-full bg-accent px-1.5 text-xs text-white">{active}</span>}
          <span className="lg:hidden"> {open ? "▴" : "▾"}</span>
        </button>
        {active > 0 && (
          <button type="button" onClick={() => set({ ...emptyChanges })} className="text-xs text-muted hover:text-accent">Clear all</button>
        )}
      </div>

      <div className={`${open ? "block" : "hidden"} lg:block`}>
        <Group title="Location">
          <LocationPicker countries={facets?.countries ?? []} places={facets?.places ?? []} value={filters.loc} onChange={(loc) => set({ loc })} />
        </Group>
        <Group title="Company">
          <MultiSelect placeholder="Search companies…" value={filters.company} onChange={(company) => set({ company })}
            options={(facets?.companies ?? []).map((c) => ({ value: c.slug, label: c.name, hint: c.jobs, domain: c.domain }))} />
        </Group>
        <Group title="Experience level">
          <Chips options={LEVELS} value={filters.level} onChange={(level) => set({ level })} />
        </Group>
        <Group title="My experience">
          <Chips single options={Object.fromEntries(Object.entries(EXPERIENCE).map(([k, e]) => [k, e.label]))}
            value={filters.exp ? [filters.exp] : []} onChange={([exp = ""]) => set({ exp })} />
        </Group>
        <Group title="Role">
          <MultiSelect placeholder="Search roles…" options={ROLE_OPTIONS} value={filters.family} onChange={(family) => set({ family })} />
        </Group>
        <Group title="Work mode">
          <Chips options={MODES} value={filters.mode} onChange={(mode) => set({ mode })} />
        </Group>
        <Group title="Employment">
          <Chips options={TYPES} value={filters.type} onChange={(type) => set({ type })} />
        </Group>
        <Group title="My degree">
          <Select label="Degree" value={filters.degree} onChange={(degree) => set({ degree })} options={[["", "Any"], ["none", "No degree"], ...Object.entries(DEGREES)]} />
        </Group>
        <Group title="Posted">
          <Select label="Posted within" value={filters.posted} onChange={(posted) => set({ posted })}
            options={[["", "Any time"], ["1", "Last 24 hours"], ["3", "Last 3 days"], ["7", "Last week"], ["30", "Last month"]]} />
        </Group>
      </div>
    </aside>
  );
}

const emptyChanges: Partial<Filters> = { q: "", loc: [], company: [], level: [], family: [], mode: [], type: [], exp: "", degree: "", posted: "" };
