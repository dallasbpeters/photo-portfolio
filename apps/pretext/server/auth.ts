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
    throw new Error("Pretext password reset email delivery failed.");
  }
}
