import Link from "next/link";
import { Logo } from "./filters";
import type { JobDetail, JobRow } from "@/lib/filters";
import { countryName, DEGREES, FAMILIES, formatDate, formatSalary, jobPath, LEVELS, MODES, TYPES } from "@/lib/labels";

export function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-md bg-hover px-1.5 py-0.5 text-xs">{children}</span>;
}

export function Tags({ job }: { job: Pick<JobRow, "seniority" | "work_mode" | "office_days" | "employment_type"> }) {
  const mode = job.work_mode && MODES[job.work_mode as keyof typeof MODES];
  const tags = [
    job.seniority && LEVELS[job.seniority as keyof typeof LEVELS],
    mode && job.work_mode === "hybrid" && job.office_days ? `${mode} · ${job.office_days} day${job.office_days > 1 ? "s" : ""}/wk` : mode,
    job.employment_type && TYPES[job.employment_type as keyof typeof TYPES],
  ].filter(Boolean);
  return <>{tags.map((t) => <Chip key={t}>{t}</Chip>)}</>;
}

// Everything we know about one job: used by the side panel on Explore and by the job's own page.
export function JobDetails({ job }: { job: JobDetail }) {
  return (
    <>
      <div className="flex items-center gap-3">
        <Logo domain={job.domain} size={44} />
        <div>
          <h1 className="text-xl font-semibold leading-tight">{job.title}</h1>
          <Link prefetch={false} href={`/companies/${job.company_slug}`} className="text-sm text-muted hover:text-fg hover:underline">{job.company}</Link>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-1"><Tags job={job} /></div>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        <dt className="text-muted">Posted</dt><dd>{job.posted_at ? formatDate(job.posted_at) : <span className="text-muted">Not stated by the company</span>}</dd>
        <dt className="text-muted">Location</dt>
        <dd>{job.locations.join(" · ") || job.countries.map(countryName).join(", ") || "Not stated"}</dd>
        <dt className="text-muted">Role</dt><dd>{FAMILIES[job.role_family as keyof typeof FAMILIES]}</dd>
        {job.years_min !== null && (<><dt className="text-muted">Experience</dt><dd>{job.years_min}+ years</dd></>)}
        {job.degree && (<><dt className="text-muted">Degree</dt><dd>{DEGREES[job.degree as keyof typeof DEGREES]}</dd></>)}
        {job.skills.length > 0 && (<><dt className="text-muted">Skills</dt><dd className="flex flex-wrap gap-1">{job.skills.map((s) => <Chip key={s}>{s}</Chip>)}</dd></>)}
        <dt className="text-muted">Salary</dt>
        <dd>{formatSalary(job) ? `${formatSalary(job)}, before tax` : <span className="text-muted">Not listed in the job ad</span>}</dd>
      </dl>
      <a href={job.url} target="_blank" rel="noopener noreferrer"
        className="mt-5 block rounded-lg bg-accent px-4 py-2.5 text-center font-medium text-white hover:opacity-90">
        Apply on {job.company}&apos;s site ↗
      </a>
      <p className="mt-3 text-center text-xs text-muted">The full description is on {job.company}&apos;s site.</p>
    </>
  );
}

// A job in a server-rendered list (company page): a plain link to the job's page.
export function JobLink({ job }: { job: JobRow }) {
  return (
    <a href={jobPath(job)} className="flex gap-3 p-3 hover:bg-hover">
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="truncate font-medium">{job.title}</h3>
          {job.posted_at && <time className="shrink-0 text-xs text-muted" dateTime={new Date(job.posted_at).toISOString()}>{formatDate(job.posted_at)}</time>}
        </div>
        <p className="truncate text-sm text-muted">
          {job.locations[0] ?? "Location not stated"}{job.locations.length > 1 && ` +${job.locations.length - 1}`}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1 empty:hidden"><Tags job={job} /></div>
        {formatSalary(job) && <p className="mt-1.5 text-sm">{formatSalary(job)}</p>}
      </div>
    </a>
  );
}
