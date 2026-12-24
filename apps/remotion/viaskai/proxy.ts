import { NextResponse } from "next/server";

/** Keep the main site's crawler middleware out of the Remotion deployment. */
export function proxy() {
  return NextResponse.next();
}

export const config = {
  matcher: ["/"],
};
