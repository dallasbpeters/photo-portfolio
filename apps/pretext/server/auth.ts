import { type BetterAuthOptions, betterAuth } from "better-auth";
import { APIError } from "better-auth/api";

type ResetMail = (email: string, url: string) => Promise<void>;

export function createPretextAuth(
  options: Pick<BetterAuthOptions, "baseURL" | "database" | "secret">,
  deliverReset: ResetMail
) {
  return betterAuth({
    ...options,
    advanced: { cookiePrefix: "pretext" },
    appName: "Pretext",
    databaseHooks: {
      session: {
        create: {
          async before(session, context) {
            const user = await context?.context.internalAdapter.findUserById(
              session.userId
            );
            if (!(user && "approved" in user) || user.approved !== true) {
              throw new APIError("FORBIDDEN", {
                message: "Your access request is awaiting approval.",
              });
            }
          },
        },
      },
    },
    emailAndPassword: {
      autoSignIn: false,
      enabled: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, url }) => deliverReset(user.email, url),
    },
    user: {
      additionalFields: {
        approved: {
          defaultValue: false,
          input: false,
          required: true,
          type: "boolean",
        },
      },
    },
  });
}

/**
 * The address reset emails come from. PRETEXT_EMAIL_FROM is the name the
 * app was built with; RESEND_FROM_EMAIL and RESEND_FROM are accepted too,
 * because they are the names Resend's own guides use and the ones set.
 */
export const mailFromOf = (
  env: Record<string, string | undefined>
): string | undefined =>
  [env.PRETEXT_EMAIL_FROM, env.RESEND_FROM_EMAIL, env.RESEND_FROM]
    .map((value) => value?.trim())
    .find(Boolean);

export async function sendResetEmail(
  apiKey: string,
  from: string,
  email: string,
  url: string
) {
  const response = await fetch("https://api.resend.com/emails", {
    body: JSON.stringify({
      from,
      subject: "Reset your Pretext password",
      text: `Use this link to reset your Pretext password:\n\n${url}`,
      to: [email],
    }),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    method: "POST",
  });
  if (!response.ok) {
    // Resend says why (an unverified sender domain, a bad key): pass it on,
    // so the failure is fixable from the log rather than a guess.
    const reason = await response.text().catch(() => "");
    console.error(
      `Pretext reset email to ${email} refused by Resend (${response.status}): ${reason}`
    );
    throw new Error(
      `Pretext password reset email delivery failed (${response.status}).`
    );
  }
}
