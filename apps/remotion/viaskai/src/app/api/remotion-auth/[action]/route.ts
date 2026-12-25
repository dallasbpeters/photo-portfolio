import { NextResponse } from "next/server";
import { remotionAuthOrigin } from "../../../../lib/remotionSession";

const paths: Record<string, string> = {
  admin: "/api/auth/login",
  client: "/api/client-auth/sign-in/email",
  exchange: "/api/auth/google",
  signout: "/api/client-auth/sign-out",
};

export async function POST(
  request: Request,
  context: { params: Promise<{ action: string }> }
) {
  const { action } = await context.params;
  const path = paths[action];
  if (!path) {
    return NextResponse.json({ error: "Unknown sign-in action" }, { status: 404 });
  }

  const headers = new Headers({
    "Content-Type": "application/json",
    Origin: remotionAuthOrigin(),
  });
  const cookie = request.headers.get("cookie");
  if (cookie) {
    headers.set("Cookie", cookie);
  }

  const upstream = await fetch(`${remotionAuthOrigin()}${path}`, {
    body: await request.text(),
    cache: "no-store",
    headers,
    method: "POST",
  });
  const responseHeaders = new Headers();
  const contentType = upstream.headers.get("content-type");
  if (contentType) {
    responseHeaders.set("Content-Type", contentType);
  }
  for (const value of upstream.headers.getSetCookie()) {
    responseHeaders.append("Set-Cookie", value);
  }
  return new Response(await upstream.arrayBuffer(), {
    headers: responseHeaders,
    status: upstream.status,
  });
}
