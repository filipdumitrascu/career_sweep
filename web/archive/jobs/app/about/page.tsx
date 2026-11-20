import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "../nav";
import { CONTACT_EMAIL, mailto } from "@/lib/labels";

export const metadata: Metadata = {
  title: "About and contact",
  description: "What CareerSweep and its code visualizer are, where the jobs come from, and how to reach us.",
  alternates: { canonical: "/about" },
};

export default function Page() {
  return (
    <PageShell>
      <div className="mx-auto max-w-2xl space-y-4 text-sm leading-relaxed">
        <h1 className="text-2xl font-semibold">About CareerSweep</h1>
        <p>
          CareerSweep helps CS students and developers get hired, with two tools: a job search that puts the open
          jobs of large companies in one place, and See Your Code, which draws your code step by step while it runs.
        </p>
        <h2 className="pt-2 text-lg font-semibold">The job search</h2>
        <p>
          Every day CareerSweep reads each company&apos;s official careers site and lists what&apos;s open, so you can{" "}
          <Link prefetch={false} href="/apply" className="text-accent hover:underline">search them all at once</Link> instead of visiting dozens of sites.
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
        <h2 className="pt-2 text-lg font-semibold">See Your Code</h2>
        <p>
          Don&apos;t just read the solution, watch it run. <Link prefetch={false} href="/visualize" className="text-accent hover:underline">Paste Python</Link> and
          step through it line by line: pointers moving through arrays, trees growing, recursion going deeper and coming back.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Your code runs in your own browser (Python compiled to WebAssembly). It is never sent to a server or stored.</li>
          <li>What gets drawn is decided from how the code uses its data, not from variable names: a class with two links to itself is a binary tree, a list passed to <code>heapq</code> is a heap.</li>
          <li>A run stops after 3,000 steps or 15 seconds, so an endless loop can&apos;t freeze the page.</li>
        </ul>
        <h2 className="pt-2 text-lg font-semibold">Contact</h2>
        <p>
          Found a mistake or code that is drawn wrong, work at a listed company and want something changed, or have an idea? Email
          {" "}<a href={mailto("CareerSweep")} className="text-accent hover:underline">{CONTACT_EMAIL}</a>.
        </p>
      </div>
    </PageShell>
  );
}
