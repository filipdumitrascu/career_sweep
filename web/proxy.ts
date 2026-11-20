import { NextResponse, type NextRequest } from "next/server";
import { allowed } from "@/lib/auth";

// Private site: HTTP Basic Auth against SITE_PASSWORD (a Vercel environment variable; any user name works).
// The browser asks once and then sends it with every request, the Python worker's files included.
// No SITE_PASSWORD set means nobody gets in, so a missing variable never leaves the site open.
export function proxy(request: NextRequest) {
  if (allowed(request.headers.get("authorization"), process.env.SITE_PASSWORD)) return NextResponse.next();
  return new NextResponse("Private site.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="See Your Code", charset="UTF-8"' },
  });
}

// Everything except Next's hashed build files and the tab icon (they hold nothing private).
export const config = { matcher: ["/((?!_next/static|_next/image|icon.svg).*)"] };
