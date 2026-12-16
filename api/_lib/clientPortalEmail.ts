import type { ShareEmail } from "./boardShareEmail.js";
import type { getSql } from "./db.js";
import { EmailNotConfiguredError, sendEmail } from "./email.js";
import { button, emailFrame, escapeHtml, P, SOFT } from "./emailLayout.js";
import { emailBrand, getSite } from "./site.js";

type Sql = ReturnType<typeof getSql>;

/** The email telling a client something was shared with them. */
const shareEmail = ({
  can,
  name,
  signsIn = false,
  to,
  url,
}: {
  /** What they can do with it, to follow "You can". */
  can: string;
  name: string;
  /** The button is a one-time sign-in link (clientAuth.ts), not the site. */
  signsIn?: boolean;
  to: string;
  url: string;
}) => {
  const brand = emailBrand(getSite());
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

/** The email telling a client a collection was shared with them. */
export const collectionShareEmail = ({
  canUpload,
  ...rest
}: Omit<Parameters<typeof shareEmail>[0], "can"> & { canUpload: boolean }) =>
  shareEmail({
    ...rest,
    can: canUpload
      ? "comment on each file, approve it or ask for changes, and add files of your own"
      : "comment on each file, and approve it or ask for changes",
  });

/** The email telling a client they may make pictures with a recipe. */
export const recipeShareEmail = (
  input: Omit<Parameters<typeof shareEmail>[0], "can">
) =>
  shareEmail({
    ...input,
    can: "make your own pictures with it, and keep the ones you like",
  });

/** The email telling a client a whole brand was shared with them. */
export const brandShareEmail = (
  input: Omit<Parameters<typeof shareEmail>[0], "can">
) =>
  shareEmail({
    ...input,
    can: "see the brand guide, download its files and slide decks, and make business cards and letterheads",
  });

/** How a send went. A failure never undoes the share: it is reported. */
const outcomeOf = async (send: () => Promise<void>): Promise<ShareEmail> => {
  try {
    await send();
    return "sent";
  } catch (err) {
    if (err instanceof EmailNotConfiguredError) {
      return "not-configured";
    }
    console.error("Share email failed", err);
    return "failed";
  }
};

/** Emails a client a brand was just shared with. */
export const sendBrandShareEmail = (
  sql: Sql,
  input: { kitId: string; origin: string; signInUrl?: string; to: string }
): Promise<ShareEmail> =>
  outcomeOf(async () => {
    const [kit] = (await sql`
      SELECT name FROM brand_kits WHERE id = ${input.kitId} LIMIT 1
    `) as { name: string }[];
    await sendEmail({
      ...brandShareEmail({
        name: kit?.name || "Your brand",
        signsIn: Boolean(input.signInUrl),
        to: input.to,
        url: input.signInUrl ?? `${input.origin}/shared`,
      }),
      to: input.to,
    });
  });

/** Emails a client a recipe was just shared with. */
export const sendRecipeShareEmail = (
  sql: Sql,
  input: { origin: string; recipeId: string; signInUrl?: string; to: string }
): Promise<ShareEmail> =>
  outcomeOf(async () => {
    const [recipe] = (await sql`
      SELECT name FROM recipes WHERE id = ${input.recipeId} LIMIT 1
    `) as { name: string }[];
    await sendEmail({
      ...recipeShareEmail({
        name: recipe?.name || "A recipe",
        signsIn: Boolean(input.signInUrl),
        to: input.to,
        url: input.signInUrl ?? `${input.origin}/shared`,
      }),
      to: input.to,
    });
  });

/**
 * Emails a client a collection was just shared with. A failure never undoes
 * the share: it is reported, so the admin can tell them another way.
 */
export const sendCollectionShareEmail = (
  sql: Sql,
  input: {
    canUpload: boolean;
    collectionId: string;
    origin: string;
    /** A one-time sign-in link for the button, when there is one. */
    signInUrl?: string;
    to: string;
  }
): Promise<ShareEmail> =>
  outcomeOf(async () => {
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
  });
