import type { NextRequest } from "next/server";
import { CACHE_HEADERS, getJob } from "@/lib/jobs";

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/jobs/[id]">) {
  const job = await getJob((await ctx.params).id);
  return job ? Response.json(job, { headers: CACHE_HEADERS }) : Response.json(null, { status: 404 });
}
