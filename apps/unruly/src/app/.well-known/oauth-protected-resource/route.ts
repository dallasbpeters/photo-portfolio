import { resourceMetadata } from "@/lib/oauth";
import { json, preflight } from "@/lib/oauthHttp";

/** Who signs people in for the connector at /api/mcp (RFC 9728). */
export const dynamic = "force-dynamic";

export function GET() {
  return json(resourceMetadata());
}

export const OPTIONS = preflight;
