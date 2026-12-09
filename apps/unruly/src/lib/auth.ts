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
import { sendEmail } from "@/lib/email";
import { inviteEmail, resetEmail, welcomeEmail } from "@/lib/emails";

/**
 * Sign-in: email and password, kept in the app's own database. Anyone may
 * make an account. It opens nothing until they start a team (and pay, when
 * billing is on) or join one with an owner's invite code (lib/team, /start).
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

/** The paths an admin adds people through. */
const ADMIN_PATHS = new Set(["/admin/create-user"]);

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

/**
 * Discord as a way to sign in (OAuth, `identify` and `email`), once its app's
 * keys are set: DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET. Its redirect is
 * /api/auth/callback/discord on each address the app is served at.
 */
const discordKeys = () => {
  const clientId = process.env.DISCORD_CLIENT_ID?.trim();
  const clientSecret = process.env.DISCORD_CLIENT_SECRET?.trim();
  return clientId && clientSecret ? { clientId, clientSecret } : null;
};

/** Whether the sign-in pages offer Discord. */
export const discordReady = () => discordKeys() !== null;

const discordProvider = () => {
  const keys = discordKeys();
  return keys ? { discord: keys } : {};
};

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
            // No team yet, so no integrations hear of it: a team's hear
            // when the person joins it (team-actions).
          },
          before: (newUser, context) => {
            // A Discord account makes an account only with an email Discord
            // has verified: else anyone could claim an address they don't
            // own, and with it an invite sent there.
            const viaDiscord = (context?.path ?? "").includes("/discord");
            if (viaDiscord && !newUser.emailVerified) {
              throw new APIError("FORBIDDEN", {
                message:
                  "Verify your email address on Discord first, then try again.",
              });
            }
            const named = isAdminEmail(newUser.email);
            return Promise.resolve({
              data: named ? { ...newUser, role: "admin" } : newUser,
            });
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
    socialProviders: discordProvider(),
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
