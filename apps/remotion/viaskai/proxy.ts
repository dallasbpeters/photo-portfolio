import { NextResponse, type NextRequest } from "next/server";

/** Keep the main site's crawler middleware out of the Remotion deployment. */
export function proxy(request: NextRequest) {
  if (!request.cookies.has("viaskai_remotion_session")) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/studio/:path*"],
};
