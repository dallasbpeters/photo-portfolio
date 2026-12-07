import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { schema } from "@/db/schema";

/**
 * Sign-in: email and password, kept in the app's own database. Only the
 * email domains in ALLOWED_EMAIL_DOMAINS may make an account, so a link to
 * the app shared outside the company opens nothing.
 */

const allowedDomains = () =>
  (process.env.ALLOWED_EMAIL_DOMAINS ?? "")
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);

export const mayJoin = (email: string, domains = allowedDomains()) => {
  const at = email.toLowerCase().split("@")[1] ?? "";
  return domains.includes(at);
};

let made: ReturnType<typeof makeAuth> | null = null;

const makeAuth = () =>
  betterAuth({
    advanced: { cookiePrefix: "unruly" },
    appName: "Unruly Authors",
    database: drizzleAdapter(db(), { provider: "pg", schema }),
    databaseHooks: {
      user: {
        create: {
          before: (newUser) => {
            if (!mayJoin(newUser.email)) {
              throw new APIError("FORBIDDEN", {
                message:
                  "That email can't make an account here. Ask your admin to add your company.",
              });
            }
            return Promise.resolve({ data: newUser });
          },
        },
      },
    },
    emailAndPassword: { enabled: true, minPasswordLength: 10 },
    plugins: [nextCookies()],
  });

/** Made on first use: a build has no database to reach. */
export const auth = () => {
  made ??= makeAuth();
  return made;
};

/** The signed-in person, or a trip to the sign-in page. */
export const requireUser = async () => {
  const asked = await headers();
  const session = await auth().api.getSession({ headers: asked });
  if (!session) {
    redirect("/sign-in");
  }
  return session.user;
};
