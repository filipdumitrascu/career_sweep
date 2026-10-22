import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "../nav";
import { CONTACT_EMAIL, mailto } from "@/lib/labels";

export const metadata: Metadata = {
  title: "About and contact",
  description: "What CareerSweep is, where its jobs come from, and how to reach us.",
  alternates: { canonical: "/about" },
};

export default function Page() {
  return (
    <PageShell>
      <div className="max-w-2xl space-y-4 text-sm leading-relaxed">
        <h1 className="text-2xl font-semibold">About CareerSweep</h1>
        <p>
          CareerSweep puts the open jobs of large companies in one place. Every day it reads each company&apos;s
          official careers site and lists what&apos;s open, so you can search them all at once instead of visiting
          dozens of sites.
        </p>
        <h2 className="pt-2 text-lg font-semibold">Where the jobs come from</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Only from the companies&apos; own careers sites, read once a day. A job closed there disappears here the next day.</li>
          <li>You always apply on the company&apos;s site: CareerSweep never asks for your CV and never sits between you and the employer.</li>
          <li>Level, work mode, skills and degree are read from the job ad automatically, so they can be wrong. The company&apos;s page is always right.</li>
          <li>Salary is shown only when the ad states it, gross, in the ad&apos;s currency.</li>
        </ul>
        <p>
          CareerSweep is an independent project and isn&apos;t affiliated with the companies it lists.
          See <Link prefetch={false} href="/companies" className="text-accent hover:underline">every company we read</Link>, or <Link prefetch={false} href="/suggest" className="text-accent hover:underline">suggest a new one</Link>.
        </p>
        <h2 className="pt-2 text-lg font-semibold">Contact</h2>
        <p>
          Found a mistake, work at a listed company and want something changed, or have an idea? Email
          {" "}<a href={mailto("CareerSweep")} className="text-accent hover:underline">{CONTACT_EMAIL}</a>.
        </p>
      </div>
    </PageShell>
  );
}
