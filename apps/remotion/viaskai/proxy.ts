import { NextResponse, type NextRequest } from "next/server";
import {
  remotionAuthOrigin,
  remotionSessionToken,
} from "./src/lib/remotionSession";

/** Keep the Studio bundle behind a live account session. */
export async function proxy(request: NextRequest) {
  const token = remotionSessionToken(request.headers.get("cookie"));
  if (!token) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  try {
    const session = await fetch(`${remotionAuthOrigin()}/api/auth/me`, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!session.ok) {
      return NextResponse.redirect(new URL("/", request.url));
    }
  } catch {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/studio/:path*"],
};
