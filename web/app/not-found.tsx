import Link from "next/link";
import { PageShell } from "./nav";

export default function NotFound() {
  return (
    <PageShell>
      <div className="py-16 text-center">
        <h1 className="text-xl font-semibold">This page isn&apos;t here</h1>
        <p className="mt-2 text-sm text-muted">If it was a job, the company has probably closed it.</p>
        <Link prefetch={false} href="/apply" className="mt-6 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white">Search open jobs</Link>
      </div>
    </PageShell>
  );
}
