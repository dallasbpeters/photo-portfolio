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

/** An address Vercel gives without its scheme, as a full origin. */
const origin = (host: string | undefined) =>
  host ? `https://${host}` : undefined;

/**
 * The app's own address, and every other address it is served at: the
 * production domain, this deployment's own address, and local development.
 */
const baseURL = () =>
  process.env.BETTER_AUTH_URL ??
  origin(process.env.VERCEL_PROJECT_PRODUCTION_URL) ??
  "http://localhost:5190";

const trustedOrigins = () =>
  [
    baseURL(),
    origin(process.env.VERCEL_URL),
    origin(process.env.VERCEL_BRANCH_URL),
    "http://localhost:5190",
  ].filter((o): o is string => Boolean(o));

let made: ReturnType<typeof makeAuth> | null = null;

const makeAuth = () =>
  betterAuth({
    advanced: { cookiePrefix: "unruly" },
    appName: "Unruly Authors",
    baseURL: baseURL(),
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
    trustedOrigins: trustedOrigins(),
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
