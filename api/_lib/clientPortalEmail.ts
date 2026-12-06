import type { ShareEmail } from "./boardShareEmail.js";
import type { getSql } from "./db.js";
import { EmailNotConfiguredError, sendEmail } from "./email.js";
import { button, emailFrame, escapeHtml, P, SOFT } from "./emailLayout.js";
import { emailBrand, getSite } from "./site.js";

type Sql = ReturnType<typeof getSql>;

/** The email telling a client a collection was shared with them. */
export const collectionShareEmail = ({
  canUpload,
  name,
  signsIn = false,
  to,
  url,
}: {
  canUpload: boolean;
  name: string;
  /** The button is a one-time sign-in link (clientAuth.ts), not the site. */
  signsIn?: boolean;
  to: string;
  url: string;
}) => {
  const brand = emailBrand(getSite());
  const can = canUpload
    ? "comment on each file, approve it or ask for changes, and add files of your own"
    : "comment on each file, and approve it or ask for changes";
  const subject = `${brand.ownerName} shared "${name}" with you`;
  const signIn = signsIn
    ? `The button signs you in: no password needed. It works once, for three days. After that, sign in on the site with ${to} and ask for a new link.`
    : `Sign in with ${to}: that is the address it is shared with.`;
  const html = emailFrame({
    brand,
    content: [
      `<p ${P}>${escapeHtml(brand.ownerName)} shared <strong>${escapeHtml(name)}</strong> with you. You can ${can}.</p>`,
      button(url, "Open it"),
      `<p ${SOFT}>${escapeHtml(signIn)}</p>`,
    ].join(""),
    kicker: "Shared with you",
    preheader: `You can ${can}.`,
    title: name,
  });
  const text = [
    `${brand.ownerName} shared "${name}" with you.`,
    `You can ${can}.`,
    "",
    `Open it: ${url}`,
    "",
    signIn,
  ].join("\n");
  return { html, subject, text };
};

/**
 * Emails a client a collection was just shared with. A failure never undoes
 * the share: it is reported, so the admin can tell them another way.
 */
export const sendCollectionShareEmail = async (
  sql: Sql,
  input: {
    canUpload: boolean;
    collectionId: string;
    origin: string;
    /** A one-time sign-in link for the button, when there is one. */
    signInUrl?: string;
    to: string;
  }
): Promise<ShareEmail> => {
  try {
    const [collection] = (await sql`
      SELECT name FROM collections WHERE id = ${input.collectionId} LIMIT 1
    `) as { name: string }[];
    await sendEmail({
      ...collectionShareEmail({
        canUpload: input.canUpload,
        name: collection?.name || "A collection",
        signsIn: Boolean(input.signInUrl),
        to: input.to,
        url: input.signInUrl ?? `${input.origin}/shared`,
      }),
      to: input.to,
    });
    return "sent";
  } catch (err) {
    if (err instanceof EmailNotConfiguredError) {
      return "not-configured";
    }
    console.error("Collection share email failed", err);
    return "failed";
  }
};
