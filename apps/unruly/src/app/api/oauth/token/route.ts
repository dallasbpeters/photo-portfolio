import { exchange } from "@/lib/oauth";
import { json, oauthFailure, preflight } from "@/lib/oauthHttp";

/** A one-time code, or a refresh token, swapped for fresh tokens. */
export const dynamic = "force-dynamic";

const formOf = async (request: Request) => {
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    const body = (await request.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    return new URLSearchParams(
      Object.entries(body).map(([k, v]) => [k, String(v)])
    );
  }
  return new URLSearchParams(await request.text());
};

/** A client id sent as HTTP Basic (id:secret) rather than in the form. */
const basicClientId = (request: Request) => {
  const header = request.headers.get("authorization") ?? "";
  if (!header.toLowerCase().startsWith("basic ")) {
    return null;
  }
  try {
    const [id] = atob(header.slice(6).trim()).split(":");
    return id ? decodeURIComponent(id) : null;
  } catch {
    return null;
  }
};

export async function POST(request: Request) {
  try {
    const form = await formOf(request);
    const basic = basicClientId(request);
    if (basic && !form.get("client_id")) {
      form.set("client_id", basic);
    }
    return json(await exchange(form));
  } catch (e) {
    return oauthFailure(e);
  }
}

export const OPTIONS = preflight;
