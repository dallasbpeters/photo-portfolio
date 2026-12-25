import { NextResponse } from "next/server";
import {
  REMOTION_SESSION_COOKIE,
  remotionAuthOrigin,
  remotionSessionToken,
} from "../../../../lib/remotionSession";

const userFor = async (token: string) => {
  const response = await fetch(`${remotionAuthOrigin()}/api/auth/me`, {
    cache: "no-store",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    return null;
  }
  return (await response.json()) as {
    email: string;
    id: string;
    role: string;
  };
};

export async function GET(request: Request) {
  const token = remotionSessionToken(request.headers.get("cookie"));
  if (!token) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  const user = await userFor(token);
  if (!user) {
    const response = NextResponse.json({ user: null }, { status: 401 });
    response.cookies.delete(REMOTION_SESSION_COOKIE);
    return response;
  }
  return NextResponse.json({ user });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { token?: unknown };
  const token = typeof body.token === "string" ? body.token : "";
  if (!token) {
    return NextResponse.json({ error: "Missing sign-in token" }, { status: 400 });
  }
  const user = await userFor(token);
  if (!user) {
    return NextResponse.json({ error: "That sign-in is no longer valid" }, { status: 401 });
  }
  const response = NextResponse.json({ user });
  response.cookies.set(REMOTION_SESSION_COOKIE, token, {
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 7,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ user: null });
  response.cookies.delete(REMOTION_SESSION_COOKIE);
  return response;
}
