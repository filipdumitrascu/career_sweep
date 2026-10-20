import type { NextRequest } from "next/server";
import { parseFilters } from "@/lib/filters";
import { CACHE_HEADERS, searchJobs } from "@/lib/jobs";

export async function GET(req: NextRequest) {
  const filters = parseFilters(Object.fromEntries(req.nextUrl.searchParams));
  return Response.json(await searchJobs(filters), { headers: CACHE_HEADERS });
}
