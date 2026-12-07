import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { schema, user as userTable } from "@/db/schema";
import { mayAddSeat, syncSeats } from "@/lib/billing";
import { sendEmail } from "@/lib/email";
import { inviteEmail, resetEmail, welcomeEmail } from "@/lib/emails";
import { emit } from "@/lib/webhooks";

/**
 * Sign-in: email and password, kept in the app's own database. Only the
 * email domains in ALLOWED_EMAIL_DOMAINS may make an account, so a link to
 * the app shared outside the company opens nothing. An admin can add
 * anyone, from the Admin page.
 *
 * Admins (Better Auth's admin plugin): the addresses in ADMIN_EMAILS are
 * admins from their first sign-in, whatever their domain; any admin can
 * make another one.
 */

const listOf = (value: string | undefined) =>
  (value ?? "")
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);

export const isAdminEmail = (
  email: string,
  admins = listOf(process.env.ADMIN_EMAILS)
) => admins.includes(email.toLowerCase());

/** The paths an admin adds people through; they skip the domain rule. */
const ADMIN_PATHS = new Set(["/admin/create-user"]);

const allowedDomains = () => listOf(process.env.ALLOWED_EMAIL_DOMAINS);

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
export const baseURL = () =>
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

/** A set-password link lasts 3 days: long enough for an invite to wait. */
const LINK_SECONDS = 60 * 60 * 24 * 3;

/** The page every set-password link lands on. */
export const SET_PASSWORD_PATH = "/set-password";

/**
 * People an admin has just added, by email, with the admin's name. Only
 * addPerson writes here, so a stranger asking for a reset link can never
 * make the app send an invite instead.
 */
export const pendingInvites = new Map<string, string>();

const makeAuth = () =>
  betterAuth({
    advanced: { cookiePrefix: "unruly" },
    appName: "Unruly Authors",
    baseURL: baseURL(),
    database: drizzleAdapter(db(), { provider: "pg", schema }),
    databaseHooks: {
      session: {
        create: {
          // An address added to ADMIN_EMAILS later is an admin from its next
          // sign-in.
          before: async (session) => {
            const [row] = await db()
              .select({ email: userTable.email, role: userTable.role })
              .from(userTable)
              .where(eq(userTable.id, session.userId));
            if (row && row.role !== "admin" && isAdminEmail(row.email)) {
              await db()
                .update(userTable)
                .set({ role: "admin", updatedAt: new Date() })
                .where(eq(userTable.id, session.userId));
            }
            return { data: session };
          },
        },
      },
      user: {
        create: {
          // Someone who made their own account gets a welcome. Someone an
          // admin added gets an invite instead, from addPerson.
          after: async (joined, context) => {
            const added = ADMIN_PATHS.has(context?.path ?? "");
            if (!added) {
              await sendEmail(welcomeEmail(joined, baseURL()));
            }
            await syncSeats();
            await emit("user.created", {
              email: joined.email,
              id: joined.id,
              name: joined.name,
              via: added ? "admin" : "sign-up",
            });
          },
          before: async (newUser, context) => {
            const byAdmin = ADMIN_PATHS.has(context?.path ?? "");
            const named = isAdminEmail(newUser.email);
            if (!(byAdmin || named || mayJoin(newUser.email))) {
              throw new APIError("FORBIDDEN", {
                message:
                  "That email can't make an account here. Ask your admin to add your company.",
              });
            }
            // Billing on and no plan yet: no new seats, except a named admin.
            const noSeat = named ? null : await mayAddSeat();
            if (noSeat) {
              throw new APIError("FORBIDDEN", { message: noSeat });
            }
            return { data: named ? { ...newUser, role: "admin" } : newUser };
          },
        },
      },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      resetPasswordTokenExpiresIn: LINK_SECONDS,
      revokeSessionsOnPasswordReset: true,
      // One link, two letters: an invite when an admin added the person,
      // a reset when they asked for one.
      sendResetPassword: async ({ url, user: to }) => {
        const by = pendingInvites.get(to.email.toLowerCase());
        pendingInvites.delete(to.email.toLowerCase());
        await sendEmail(by ? inviteEmail(to, by, url) : resetEmail(to, url));
      },
    },
    plugins: [
      admin({
        adminRoles: ["admin"],
        bannedUserMessage:
          "This account is blocked. Ask your admin to unblock it.",
        defaultRole: "user",
      }),
      nextCookies(),
    ],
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

/** The signed-in admin, or a trip back to the Wire for anyone else. */
export const requireAdmin = async () => {
  const me = await requireUser();
  if (me.role !== "admin") {
    redirect("/wire");
  }
  return me;
};
