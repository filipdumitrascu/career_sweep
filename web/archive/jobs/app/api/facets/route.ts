import { connection } from "next/server";
import { CACHE_HEADERS, getFacets } from "@/lib/jobs";

export async function GET() {
  await connection(); // run per request (then cached by the CDN), never frozen at build time
  return Response.json(await getFacets(), { headers: CACHE_HEADERS });
}
