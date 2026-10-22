import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Logo } from "../filters";
import { PageShell } from "../nav";
import { companyList } from "@/lib/pages";

export const metadata: Metadata = {
  title: "Companies",
  description: "Every company CareerSweep reads daily, with its number of open jobs.",
  alternates: { canonical: "/companies" },
};

async function List() {
  await connection(); // read the database when someone visits, never while building the site
  const companies = await companyList();
  return (
    <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
      {companies.map((c) => (
        <li key={c.slug}>
          <Link prefetch={false} href={`/companies/${c.slug}`} className="flex items-center gap-3 rounded-xl border border-line p-3 hover:bg-hover">
            <Logo domain={c.domain} />
            <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
            <span className="text-sm text-muted">{c.jobs.toLocaleString("en")}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Page() {
  return (
    <PageShell>
      <h1 className="text-2xl font-semibold">Companies</h1>
      <p className="mb-5 mt-1 text-sm text-muted">
        We read these companies&apos; careers sites every day. Missing one? <Link prefetch={false} href="/suggest" className="text-accent hover:underline">Suggest it</Link>.
      </p>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-hover/40" />}>
        <List />
      </Suspense>
    </PageShell>
  );
}
