import Link from "next/link";
import { PageShell } from "./nav";

const PARTS = [
  {
    href: "/apply",
    title: "Every job in one place",
    text: "We read the careers sites of large companies like Google, Microsoft and Amazon every day. Search all their open jobs at once, then apply on the company's own site.",
    cta: "Search jobs",
  },
  {
    href: "/visualize",
    title: "Don't just read the solution. Watch it run.",
    text: "Paste Python and step through it line by line: the call stack, arrays, trees, graphs and heaps are drawn as they change. Your code runs in your browser.",
    cta: "Visualize your code",
  },
];

export default function Page() {
  return (
    <PageShell>
      <section className="py-10 text-center sm:py-16">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Learn it, then land it.</h1>
        <p className="mx-auto mt-4 max-w-2xl text-lg text-muted">
          Two free tools for CS students and developers: watch your code run to understand algorithms, then find an
          open job at the companies you want.
        </p>
      </section>
      <div className="grid gap-4 sm:grid-cols-2">
        {PARTS.map((p) => (
          <Link key={p.href} prefetch={false} href={p.href}
            className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-6 transition hover:-translate-y-0.5 hover:border-accent">
            <h2 className="text-xl font-semibold">{p.title}</h2>
            <p className="flex-1 text-sm leading-relaxed text-muted">{p.text}</p>
            <span className="text-sm font-semibold text-accent">{p.cta} →</span>
          </Link>
        ))}
      </div>
    </PageShell>
  );
}
