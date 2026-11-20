import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "../nav";
import { CONTACT_EMAIL, mailto } from "@/lib/labels";

export const metadata: Metadata = {
  title: "Suggest a company",
  description: "Tell us which company's jobs CareerSweep should show next.",
  alternates: { canonical: "/suggest" },
};

export default function Page() {
  return (
    <PageShell>
      <div className="mx-auto max-w-lg space-y-4 text-sm leading-relaxed">
        <h1 className="text-2xl font-semibold">Suggest a company</h1>
        <p>
          Which company&apos;s jobs should CareerSweep show? Check the <Link prefetch={false} href="/companies" className="text-accent hover:underline">list of companies</Link> first,
          then email us its name and, if you know it, the page where it lists its jobs. We add the most requested ones.
        </p>
        <a href={mailto("Company suggestion", "Company:\nCareers page (optional):\n")}
          className="inline-block rounded-lg bg-accent px-4 py-2 font-medium text-white hover:opacity-90">
          Email a suggestion
        </a>
        <p className="text-muted">Or write to <a href={mailto("Company suggestion")} className="underline">{CONTACT_EMAIL}</a>.</p>
      </div>
    </PageShell>
  );
}
