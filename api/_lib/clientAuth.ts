import { createHash, randomUUID } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { magicLink } from "better-auth/plugins";
import { clientAuthSchema } from "../../db/clientAuthSchema.js";
import {
  clientPassword,
  RESET_SECONDS,
  sendPasswordResetEmail,
} from "./clientPassword.js";
import {
  sendBrandShareEmail,
  sendCollectionShareEmail,
  sendRecipeShareEmail,
} from "./clientPortalEmail.js";
import { getSql } from "./db.js";
import { EmailNotConfiguredError, sendEmail } from "./email.js";
import { button, emailFrame, escapeHtml, P, SOFT } from "./emailLayout.js";
import { getDb } from "./orm.js";
import { emailBrand, getSite } from "./site.js";

/**
 * Client sign-in, with Better Auth (db/patches/068_client_auth.sql).
 *
 * A client is anyone a collection is shared with. They may have no Google
 * account, so they sign in with their email. Nobody signs themselves up: the
 * account is made when the admin shares a collection with the address
 * (inviteClient), and that share's email carries the first sign-in link
 * (magic link). Signed in by it, the client chooses a password
 * (clientPassword.ts), and signs in with email and password from then on.
 * A link by email stays as the way back in for anyone without one.
 *
 * Better Auth only proves who the client is. Once it has, the browser trades
 * its session for the site's own token (clientSessionUser, api/auth/google.ts),
 * so every endpoint keeps reading one kind of token and the portal's rules
 * stay where they are (clientPortal.ts).
 *
 * Served at /api/client-auth/*, rewritten to api/auth/me.ts (the project is at
 * Vercel's function limit), and kept apart from Neon Auth's Google sign-in.
 */

export const CLIENT_AUTH_PATH = "/api/client-auth";
/** How long a sign-in link works: long enough for an invite read days later. */
const LINK_SECONDS = 3 * 24 * 60 * 60;

/** A secret of its own, from the site's: never the same value twice. */
const secret = (): string => {
  const own = process.env.BETTER_AUTH_SECRET?.trim();
  if (own) {
    return own;
  }
  const base = process.env.JWT_SECRET;
  if (!base) {
    throw new Error("JWT_SECRET is not configured");
  }
  return createHash("sha256").update(`client-auth:${base}`).digest("hex");
};

/**
 * Through Drizzle, as every other read and write (orm.ts). The HTTP driver
 * has no transactions, so Better Auth is told to work without them.
 */
const database = () =>
  drizzleAdapter(getDb(), {
    provider: "pg",
    schema: clientAuthSchema,
    transaction: false,
  });

/** What a share invite carries to the email that sends its link. */
type ShareMeta =
  | { canUpload: boolean; collectionId: string }
  | { kitId: string }
  | { recipeId: string };

/**
 * Shares in progress, by a random ticket that only inviteClient knows. The
 * public magic-link endpoint accepts any `metadata` in its body, so a share
 * is never read from there: only a ticket made here, in this process, turns
 * a link into a share email. The ticket also keeps two invites to the same
 * address at once from reading each other's result.
 */
interface PendingShare {
  email: string;
  /** They chose a password already, so the email doesn't ask for one. */
  hasPassword: boolean;
  result?: Awaited<ReturnType<typeof sendCollectionShareEmail>>;
  share: ShareMeta;
}
const pending = new Map<string, PendingShare>();

const ticketOf = (meta: unknown): string | null => {
  const ticket = (meta as { shareTicket?: unknown } | null | undefined)
    ?.shareTicket;
  return typeof ticket === "string" ? ticket : null;
};

/** The share's email, with the sign-in link in it. */
const sendShare = (
  share: ShareMeta,
  link: {
    hasPassword: boolean;
    origin: string;
    signInUrl: string;
    to: string;
  }
) => {
  if ("kitId" in share) {
    return sendBrandShareEmail(getSql(), { ...share, ...link });
  }
  if ("recipeId" in share) {
    return sendRecipeShareEmail(getSql(), { ...share, ...link });
  }
  return sendCollectionShareEmail(getSql(), { ...share, ...link });
};

/** A plain sign-in link, asked for on the sign-in page. */
const sendSignInLink = async (to: string, url: string) => {
  const brand = emailBrand(getSite());
  const subject = `Sign in to ${brand.ownerName}`;
  const note =
    "The link works once, for three days. If you haven't chosen a password yet, you'll be asked to choose one after it signs you in. If you didn't ask for this, ignore this email.";
  await sendEmail({
    html: emailFrame({
      brand,
      content: [
        `<p ${P}>Here is your link to sign in.</p>`,
        button(url, "Sign in"),
        `<p ${SOFT}>${escapeHtml(note)}</p>`,
      ].join(""),
      kicker: "Sign in",
      preheader: "Your sign-in link.",
      title: subject,
    }),
    subject,
    text: `Sign in: ${url}\n\n${note}`,
    to,
  });
};

/** Better Auth's account store, as a plugin's request hands it over. */
interface Accounts {
  createUser: (
    user: { email: string; emailVerified: boolean; name: string },
    source: { method: string }
  ) => Promise<unknown>;
  findUserByEmail: (email: string) => Promise<unknown>;
}

/**
 * Whether an address belongs to a client: one with a sign-in account, or any
 * client on the site's list without one yet (shared a collection or a brand
 * before accounts were made on sharing, or added on the People page). That
 * account is made now, so their first link works.
 */
const isClient = async (accounts: Accounts, email: string) => {
  if (await accounts.findUserByEmail(email)) {
    return true;
  }
  const shared = (await getSql()`
    SELECT 1 FROM users WHERE email = ${email} AND role = 'member' LIMIT 1
  `) as unknown[];
  if (shared.length === 0) {
    return false;
  }
  await accounts.createUser(
    { email, emailVerified: true, name: email.split("@")[0] ?? email },
    { method: "admin" }
  );
  return true;
};

const instances = new Map<string, ReturnType<typeof makeAuth>>();

const makeAuth = (origin: string) =>
  betterAuth({
    account: { modelName: "client_auth_account" },
    appName: getSite().name,
    basePath: CLIENT_AUTH_PATH,
    baseURL: origin,
    database: database(),
    emailAndPassword: {
      autoSignIn: true,
      disableSignUp: true,
      enabled: true,
      resetPasswordTokenExpiresIn: RESET_SECONDS,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, url }) =>
        sendPasswordResetEmail(user.email, url).catch((err: unknown) => {
          if (!(err instanceof EmailNotConfiguredError)) {
            console.error("Password reset email failed", err);
          }
        }),
    },
    plugins: [
      clientPassword(),
      magicLink({
        disableSignUp: true,
        expiresIn: LINK_SECONDS,
        sendMagicLink: async ({ email, metadata, url }, ctx) => {
          const ticket = ticketOf(metadata);
          const invite = ticket ? pending.get(ticket) : undefined;
          if (invite && invite.email === email) {
            const link = {
              hasPassword: invite.hasPassword,
              origin,
              signInUrl: url,
              to: email,
            };
            invite.result = await sendShare(invite.share, link);
            return;
          }
          // Better Auth sends a link to any address typed in. Only a client
          // gets one, so the site never mails strangers on request.
          if (!(ctx && (await isClient(ctx.context.internalAdapter, email)))) {
            return;
          }
          await sendSignInLink(email, url).catch((err: unknown) => {
            if (!(err instanceof EmailNotConfiguredError)) {
              console.error("Sign-in link email failed", err);
            }
          });
        },
      }),
    ],
    secret: secret(),
    session: { modelName: "client_auth_session" },
    trustedOrigins: [origin],
    user: { modelName: "client_auth_user" },
    verification: { modelName: "client_auth_verification" },
  });

/** Better Auth for this site's address (links and cookies are made for it). */
export const clientAuth = (requested: string) => {
  const origin = trustedOrigin(requested);
  const known = instances.get(origin);
  if (known) {
    return known;
  }
  const made = makeAuth(origin);
  instances.set(origin, made);
  return made;
};

/**
 * Makes the client's account if they have none, and emails the share (of a
 * collection, a recipe or a brand) with a sign-in link in it. Answers how the email went.
 */
export const inviteClient = async (
  origin: string,
  email: string,
  share: ShareMeta
) => {
  const auth = clientAuth(origin);
  const site = trustedOrigin(origin);
  const ctx = await auth.$context;
  const known = await ctx.internalAdapter.findUserByEmail(email);
  if (!known) {
    // Made by the admin: the address is the one they shared with.
    await ctx.internalAdapter.createUser(
      {
        email,
        emailVerified: true,
        name: email.split("@")[0] ?? email,
      },
      { method: "admin" }
    );
  }
  const account = known
    ? await ctx.internalAdapter.findCredentialAccount(known.user.id)
    : null;
  const ticket = randomUUID();
  const invite: PendingShare = {
    email,
    hasPassword: Boolean(account?.password),
    share,
  };
  pending.set(ticket, invite);
  try {
    await auth.api.signInMagicLink({
      body: {
        callbackURL: `${site}/shared`,
        email,
        metadata: { shareTicket: ticket },
      },
      headers: new Headers({ origin: site }),
    });
  } finally {
    pending.delete(ticket);
  }
  return invite.result ?? "failed";
};

/** The address a Better Auth session cookie proves, or null. */
export const clientSessionEmail = async (
  origin: string,
  req: VercelRequest
): Promise<string | null> => {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") {
      headers.set(key, value);
    }
  }
  const session = await clientAuth(origin).api.getSession({ headers });
  return session?.user.email?.toLowerCase() ?? null;
};

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const SCHEME = /^https?:\/\//;

/**
 * An origin sign-in links may point at: the site's own addresses, this
 * deployment's Vercel addresses, CORS_ALLOWED_ORIGINS, or a local dev
 * server. Anything else (a forged Host header) falls back to the site's
 * first address, so an emailed link can never carry its token elsewhere.
 */
const trustedOrigin = (origin: string): string => {
  const site = getSite();
  const allowed = new Set(site.origins);
  for (const host of [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]) {
    if (host?.trim()) {
      allowed.add(`https://${host.trim()}`);
    }
  }
  for (const extra of (process.env.CORS_ALLOWED_ORIGINS ?? "").split(",")) {
    if (extra.trim()) {
      allowed.add(extra.trim());
    }
  }
  if (allowed.has(origin)) {
    return origin;
  }
  const host = origin.replace(SCHEME, "");
  if (LOCAL_HOST.test(host)) {
    return origin;
  }
  return site.origins[0] ?? `https://${site.domain}`;
};

/** The request's address as the site was reached: links point back here. */
export const originOf = (req: VercelRequest): string => {
  const host = req.headers["x-forwarded-host"] ?? req.headers.host ?? "";
  const proto = req.headers["x-forwarded-proto"] ?? "https";
  return trustedOrigin(
    `${String(proto).split(",")[0]}://${String(host).split(",")[0]}`
  );
};

/**
 * "Forgot your password?" from a client with no sign-in account yet (one
 * only on the site's list): their account is made first, so Better Auth
 * has someone to send the email to. Anyone else still gets nothing.
 */
const readyForReset = async (
  origin: string,
  path: string,
  body: string | undefined
) => {
  if (path !== "request-password-reset" || !body) {
    return;
  }
  let parsed: { email?: unknown };
  try {
    parsed = JSON.parse(body) as { email?: unknown };
  } catch {
    return;
  }
  const { email } = parsed;
  if (typeof email !== "string" || !email.includes("@")) {
    return;
  }
  const ctx = await clientAuth(origin).$context;
  await isClient(ctx.internalAdapter, email.trim().toLowerCase());
};

/**
 * One Better Auth request (/api/client-auth/<path>), from Vercel's request
 * to Better Auth's fetch handler and its answer back, cookies and all.
 */
export const serveClientAuth = async (
  req: VercelRequest,
  res: VercelResponse,
  path: string
) => {
  const origin = originOf(req);
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(req.query)) {
    if (key !== "ba" && typeof value === "string") {
      query.set(key, value);
    }
  }
  const search = query.toString();
  const url = `${origin}${CLIENT_AUTH_PATH}/${path}${search ? `?${search}` : ""}`;
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (typeof value === "string") {
      headers.set(key, value);
    }
  }
  const method = req.method ?? "GET";
  const hasBody =
    method !== "GET" &&
    method !== "HEAD" &&
    req.body !== null &&
    req.body !== undefined;
  let body: string | undefined;
  if (hasBody) {
    body = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
  }
  await readyForReset(origin, path, body);
  const answer = await clientAuth(origin).handler(
    new Request(url, {
      body,
      headers,
      method,
    })
  );
  res.status(answer.status);
  for (const [key, value] of answer.headers) {
    if (key.toLowerCase() !== "set-cookie") {
      res.setHeader(key, value);
    }
  }
  const cookies = answer.headers.getSetCookie();
  if (cookies.length > 0) {
    res.setHeader("set-cookie", cookies);
  }
  res.send(Buffer.from(await answer.arrayBuffer()));
};
