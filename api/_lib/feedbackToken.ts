import { createHash } from "node:crypto";
import jwt from "jsonwebtoken";
import type { FeedbackUser } from "../../config/webFeedback.js";

/**
 * The widget's own sign-in token, kept apart from the site's.
 *
 * The widget runs on a client's website and keeps its token there. The
 * site's own token would open the client's whole portal from that page, so
 * the sign-in popup (app/feedback/sign-in) trades it for this one instead:
 * signed with a secret of its own, for one feedback project, and good for
 * nothing else. getSessionUser never accepts it, and this never accepts
 * the site's.
 */

const LIFETIME = "30d";

interface Claims {
  email: string;
  name: string;
  pid: string;
  role: "admin" | "member";
  sub: string;
}

const secret = (): string => {
  const base = process.env.JWT_SECRET;
  if (!base || base.length < 16) {
    throw new Error("JWT_SECRET must be set (minimum 16 characters)");
  }
  return createHash("sha256").update(`web-feedback:${base}`).digest("hex");
};

export interface FeedbackSession extends FeedbackUser {
  projectId: string;
  userId: string;
}

export const signFeedbackToken = (session: FeedbackSession): string => {
  const claims: Claims = {
    email: session.email,
    name: session.name,
    pid: session.projectId,
    role: session.role,
    sub: session.userId,
  };
  return jwt.sign(claims, secret(), { expiresIn: LIFETIME });
};

/** The session a Bearer header carries for this project, or null. */
export const feedbackSessionOf = (
  authHeader: string | undefined,
  projectId: string
): FeedbackSession | null => {
  if (!authHeader?.startsWith("Bearer ")) {
    return null;
  }
  try {
    const c = jwt.verify(authHeader.slice(7), secret()) as Partial<Claims>;
    if (!(c.sub && c.email && c.pid === projectId)) {
      return null;
    }
    return {
      email: c.email,
      name: c.name || c.email,
      projectId,
      role: c.role === "admin" ? "admin" : "member",
      userId: c.sub,
    };
  } catch {
    return null;
  }
};
