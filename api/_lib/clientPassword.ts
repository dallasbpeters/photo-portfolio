import type { BetterAuthPlugin } from "better-auth";
import {
  APIError,
  createAuthEndpoint,
  sensitiveSessionMiddleware,
  sessionMiddleware,
} from "better-auth/api";
import { z } from "zod";
import { sendEmail } from "./email.js";
import { button, emailFrame, escapeHtml, P, SOFT } from "./emailLayout.js";
import { emailBrand, getSite } from "./site.js";

/**
 * A client's own password (api/_lib/clientAuth.ts).
 *
 * A client's first way in is the link in their invite. Once that has signed
 * them in, the portal asks them to choose a password, and from then on they
 * sign in with their email and that password, as often as they like.
 *
 * Better Auth stores and checks the password (its own hashing, in
 * client_auth_account). What it lacks is a way for a signed-in user with no
 * password yet to set their first one over HTTP: its setPassword is
 * server-only. These two endpoints are that way, and nothing more:
 *
 * - GET  /client-password/status  whether the signed-in client has one yet
 * - POST /client-password/set     sets the first one; never replaces one
 *
 * Changing a password they already have goes through "Forgot your password?",
 * which emails a reset link, so a borrowed session alone can't change it.
 */

/** A credential account with a password: the client has chosen one. */
const passwordOf = async (
  ctx: {
    context: {
      internalAdapter: {
        findCredentialAccount: (
          userId: string
        ) => Promise<{ id: string; password?: string | null } | null>;
      };
    };
  },
  userId: string
) => {
  const account =
    await ctx.context.internalAdapter.findCredentialAccount(userId);
  return { account, has: Boolean(account?.password) };
};

export const clientPassword = () =>
  ({
    endpoints: {
      clientPasswordSet: createAuthEndpoint(
        "/client-password/set",
        {
          body: z.object({ newPassword: z.string() }),
          method: "POST",
          use: [sensitiveSessionMiddleware],
        },
        async (ctx) => {
          const { newPassword } = ctx.body;
          const { minPasswordLength, maxPasswordLength } =
            ctx.context.password.config;
          if (newPassword.length < minPasswordLength) {
            throw new APIError("BAD_REQUEST", {
              message: `Your password needs at least ${minPasswordLength} characters.`,
            });
          }
          if (newPassword.length > maxPasswordLength) {
            throw new APIError("BAD_REQUEST", {
              message: `Your password can be at most ${maxPasswordLength} characters.`,
            });
          }
          const userId = ctx.context.session.user.id;
          const { account, has } = await passwordOf(ctx, userId);
          if (has) {
            throw new APIError("BAD_REQUEST", {
              message:
                "You already have a password. Use “Forgot your password?” on the sign-in page to change it.",
            });
          }
          const hash = await ctx.context.password.hash(newPassword);
          if (account) {
            await ctx.context.internalAdapter.updateAccount(account.id, {
              password: hash,
            });
          } else {
            await ctx.context.internalAdapter.linkAccount({
              accountId: userId,
              password: hash,
              providerId: "credential",
              userId,
            });
          }
          return ctx.json({ status: true });
        }
      ),
      clientPasswordStatus: createAuthEndpoint(
        "/client-password/status",
        { method: "GET", use: [sessionMiddleware] },
        async (ctx) => {
          const { has } = await passwordOf(ctx, ctx.context.session.user.id);
          return ctx.json({ hasPassword: has });
        }
      ),
    },
    id: "client-password",
  }) satisfies BetterAuthPlugin;

/** How long a "choose a new password" link works. */
export const RESET_SECONDS = 60 * 60;

/** The email behind "Forgot your password?" on the clients' sign-in page. */
export const passwordResetEmail = ({
  to,
  url,
}: {
  to: string;
  url: string;
}) => {
  const brand = emailBrand(getSite());
  const subject = `Choose a new password for ${brand.ownerName}`;
  const ask = `Someone asked to reset the password for ${to}. Use the button to choose a new one.`;
  const timing =
    "The link works once, for the next hour. Your old password keeps working until you choose a new one.";
  const unasked =
    "If you didn't ask for this, ignore this email. Nothing changes.";
  const html = emailFrame({
    brand,
    content: [
      `<p ${P}>${escapeHtml(ask)}</p>`,
      button(url, "Choose a new password"),
      `<p ${SOFT}>${escapeHtml(timing)}</p>`,
      `<p ${SOFT}>${escapeHtml(unasked)}</p>`,
    ].join(""),
    kicker: "Password",
    preheader: "Your link to choose a new password.",
    title: "Choose a new password",
  });
  const text = [
    ask,
    "",
    `Choose a new password: ${url}`,
    "",
    timing,
    unasked,
  ].join("\n");
  return { html, subject, text };
};

export const sendPasswordResetEmail = (to: string, url: string) =>
  sendEmail({ ...passwordResetEmail({ to, url }), to });
