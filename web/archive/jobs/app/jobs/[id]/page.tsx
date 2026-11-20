import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { JobDetails } from "../../job-bits";
import { PageShell } from "../../nav";
import type { JobDetail } from "@/lib/filters";
import { countryName, FAMILIES, jobPath, LEVELS, SITE_URL } from "@/lib/labels";
import { jobPage } from "@/lib/pages";

// "/jobs/123-senior-software-engineer" -> job 123 (the words after the id are only for readers)
const load = async (params: PageProps<"/jobs/[id]">["params"]) => {
  const id = (await params).id.match(/^\d+/)?.[0];
  return id ? jobPage(id) : null;
};

const summary = (j: JobDetail) =>
  `${j.title} at ${j.company}${j.locations[0] ? `, ${j.locations[0]}` : ""}. ` +
  [j.seniority && `Level: ${LEVELS[j.seniority as keyof typeof LEVELS]}.`,
   j.skills.length && `Skills: ${j.skills.join(", ")}.`].filter(Boolean).join(" ") +
  ` Apply on ${j.company}'s official careers site.`;

export async function generateMetadata({ params }: PageProps<"/jobs/[id]">): Promise<Metadata> {
  const job = await load(params);
  if (!job) return { title: "Job not found", robots: { index: false } };
  return { title: `${job.title} at ${job.company}`, description: summary(job), alternates: { canonical: jobPath(job) } };
}

const EMPLOYMENT = { "full-time": "FULL_TIME", "part-time": "PART_TIME", contract: "CONTRACTOR" };

// schema.org JobPosting: what Google reads to show a job in search (https://developers.google.com/search/docs/appearance/structured-data/job-posting)
function jobPosting(j: JobDetail) {
  const cityCountries = new Set(j.places.map((p) => p.slice(0, 2)));
  const where = [
    ...j.places.map((p) => ({ addressLocality: p.slice(3), addressCountry: p.slice(0, 2) })),
    ...j.countries.filter((c) => !cityCountries.has(c)).map((c) => ({ addressCountry: c })),
  ];
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: j.title,
    // shortcut: we don't store descriptions (storage budget), so this is a summary; Google may skip rich results for it
    description: `${summary(j)} Role: ${FAMILIES[j.role_family as keyof typeof FAMILIES]}.`,
    ...(j.posted_at && { datePosted: new Date(j.posted_at).toISOString() }),
    url: SITE_URL + jobPath(j),
    directApply: false,
    identifier: { "@type": "PropertyValue", name: j.company, value: j.id },
    hiringOrganization: { "@type": "Organization", name: j.company, ...(j.domain && { sameAs: `https://${j.domain}` }) },
    employmentType: [j.seniority === "intern" && "INTERN", EMPLOYMENT[j.employment_type as keyof typeof EMPLOYMENT]].filter(Boolean),
    ...(where.length && { jobLocation: where.map((address) => ({ "@type": "Place", address: { "@type": "PostalAddress", ...address } })) }),
    ...(j.work_mode === "remote" && {
      jobLocationType: "TELECOMMUTE",
      applicantLocationRequirements: j.countries.map((c) => ({ "@type": "Country", name: countryName(c) })),
    }),
    ...(j.salary_min && j.salary_currency && {
      baseSalary: {
        "@type": "MonetaryAmount",
        currency: j.salary_currency,
        value: {
          "@type": "QuantitativeValue",
          unitText: j.salary_period?.toUpperCase(),
          ...(j.salary_max ? { minValue: Number(j.salary_min), maxValue: Number(j.salary_max) } : { value: Number(j.salary_min) }),
        },
      },
    }),
  };
}

async function Job({ params }: Pick<PageProps<"/jobs/[id]">, "params">) {
  const job = await load(params);
  if (!job) notFound();
  return (
    <>
      {/* "<" escaped so a job title can never close the script tag */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jobPosting(job)).replace(/</g, "\\u003c") }} />
      <JobDetails job={job} />
      <p className="mt-6 text-sm">
        <Link prefetch={false} href={`/companies/${job.company_slug}`} className="text-accent hover:underline">All {job.company} jobs →</Link>
      </p>
    </>
  );
}

export default function Page({ params }: PageProps<"/jobs/[id]">) {
  return (
    <PageShell>
      <article className="mx-auto max-w-2xl rounded-xl border border-line p-5">
        <Suspense fallback={<div className="h-72 animate-pulse rounded bg-hover/40" />}>
          <Job params={params} />
        </Suspense>
      </article>
    </PageShell>
  );
}
