import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "../../filters";
import { JobLink } from "../../job-bits";
import { PageShell } from "../../nav";
import { countryName, placeName } from "@/lib/labels";
import { companyPage } from "@/lib/pages";

export async function generateMetadata({ params }: PageProps<"/companies/[slug]">): Promise<Metadata> {
  const data = await companyPage((await params).slug);
  if (!data) return { title: "Company not found", robots: { index: false } };
  const { name, jobs, slug } = data.company;
  return {
    title: `${name} jobs`,
    description: `${jobs.toLocaleString("en")} open jobs at ${name}, updated daily, with links to apply on ${name}'s official site.`,
    alternates: { canonical: `/companies/${slug}` },
  };
}

const search = (slug: string, loc?: string) => `/apply?company=${slug}${loc ? `&loc=${encodeURIComponent(loc)}` : ""}`;

async function Company({ params }: Pick<PageProps<"/companies/[slug]">, "params">) {
  const data = await companyPage((await params).slug);
  if (!data) notFound();
  const { company: c, offices, countries, recent } = data;
  return (
    <>
      <div className="flex items-center gap-4">
        <Logo domain={c.domain} size={56} />
        <div>
          <h1 className="text-2xl font-semibold">{c.name} jobs</h1>
          <p className="text-sm text-muted">{c.jobs.toLocaleString("en")} open jobs, updated daily</p>
        </div>
      </div>
      <a href={search(c.slug)} className="mt-4 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90">
        Search and filter all {c.name} jobs
      </a>

      {countries.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-semibold">Offices</h2>
          {/* cities first; countries list jobs open anywhere in that country, too */}
          <ul className="flex flex-wrap gap-2 text-sm">
            {offices.slice(0, 60).map((o) => (
              <li key={o.place}><a href={search(c.slug, o.place)} className="block rounded-lg border border-line px-2.5 py-1 hover:bg-hover">{placeName(o.place)} <span className="text-muted">{o.jobs}</span></a></li>
            ))}
          </ul>
          <h3 className="mb-2 mt-5 text-sm font-semibold text-muted">By country</h3>
          <ul className="flex flex-wrap gap-2 text-sm">
            {countries.map((o) => (
              <li key={o.code}><a href={search(c.slug, o.code)} className="block rounded-lg border border-line px-2.5 py-1 hover:bg-hover">{countryName(o.code)} <span className="text-muted">{o.jobs}</span></a></li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8">
        <h2 className="mb-3 font-semibold">Latest jobs</h2>
        {recent.length ? (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {recent.map((j) => <li key={j.id}><JobLink job={j} /></li>)}
          </ul>
        ) : <p className="text-sm text-muted">No open jobs right now.</p>}
        {c.jobs > recent.length && (
          <p className="mt-4 text-sm"><a href={search(c.slug)} className="text-accent hover:underline">See all {c.jobs.toLocaleString("en")} jobs →</a></p>
        )}
      </section>
    </>
  );
}

export default function Page({ params }: PageProps<"/companies/[slug]">) {
  return (
    <PageShell>
      <p className="mb-4 text-sm"><Link prefetch={false} href="/companies" className="text-muted hover:text-fg">← All companies</Link></p>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-hover/40" />}>
        <Company params={params} />
      </Suspense>
    </PageShell>
  );
}
