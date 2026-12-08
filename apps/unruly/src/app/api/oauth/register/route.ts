import { registerClient } from "@/lib/oauth";
import { json, oauthFailure, preflight } from "@/lib/oauthHttp";

/** An app (Claude) registers itself before people sign in (RFC 7591). */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json().catch(() => null);
    return json(await registerClient(body), 201);
  } catch (e) {
    return oauthFailure(e);
  }
}

export const OPTIONS = preflight;
