import { serverMetadata } from "@/lib/oauth";
import { json, preflight } from "@/lib/oauthHttp";

/** Where Claude finds each step of signing in (RFC 8414). */
export const dynamic = "force-dynamic";

export function GET() {
  return json(serverMetadata());
}

export const OPTIONS = preflight;
