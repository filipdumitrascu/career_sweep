import { createHash, timingSafeEqual } from "node:crypto";

const digest = (s: string) => createHash("sha256").update(s).digest(); // equal lengths for timingSafeEqual

/** True when an Authorization header carries `password` as HTTP Basic Auth (any user name). No password set: never. */
export function allowed(authorization: string | null, password: string | undefined): boolean {
  const [scheme, encoded = ""] = (authorization ?? "").split(" ");
  const given = scheme === "Basic" ? Buffer.from(encoded, "base64").toString().split(":").slice(1).join(":") : "";
  return !!password && !!given && timingSafeEqual(digest(given), digest(password));
}
