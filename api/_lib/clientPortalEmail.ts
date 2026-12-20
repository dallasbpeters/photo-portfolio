import type { ShareEmail } from "./boardShareEmail.js";
import type { getSql } from "./db.js";
import { EmailNotConfiguredError, sendEmail } from "./email.js";
import {
  button,
  emailFrame,
  escapeHtml,
  H3,
  LI,
  P,
  SOFT,
} from "./emailLayout.js";
import { emailBrand, getSite } from "./site.js";

type Sql = ReturnType<typeof getSql>;

/** A numbered list, in the email's type. */
const steps = (items: string[]) =>
  `<ol style="margin:0 0 0.875rem;padding-left:20px">${items
    .map((item) => `<li ${LI}>${escapeHtml(item)}</li>`)
    .join("")}</ol>`;

/** A plain list, in the email's type. */
const points = (items: string[]) =>
  `<ul style="margin:0 0 0.875rem;padding-left:20px">${items
    .map((item) => `<li ${LI}>${escapeHtml(item)}</li>`)
    .join("")}</ul>`;

/**
 * The first part of a share email: how to get in now. A link that signs in
 * a client with no password yet also has them choose one; a client who has
 * one just opens it; with no link, they sign in on the site.
 */
const firstSteps = ({
  hasPassword,
  page,
  signsIn,
  to,
}: {
  hasPassword: boolean;
  page: string;
  signsIn: boolean;
  to: string;
}) => {
  const viaLink = `Use the button below. It signs you in as ${to}, with no password needed.`;
  if (!signsIn) {
    return {
      button: "Open it",
      heading: "Open it",
      steps: [
        `Go to ${page} and sign in with ${to} and your password.`,
        `No password yet? Enter ${to} and choose "Email me a sign-in link". The link signs you in, and the page then asks you to choose a password.`,
      ],
    };
  }
  if (hasPassword) {
    return {
      button: "Open it",
      heading: "Open it",
      steps: [
        viaLink,
        "You'll land on the page with everything that's shared with you, this included.",
      ],
    };
  }
  return {
    button: "Sign in and choose a password",
    heading: "Your first sign-in",
    steps: [
      viaLink,
      "Choose a password when the page asks for one. It needs at least 8 characters, and you'll use it every time after this.",
      "You'll then see everything that's shared with you, this included.",
    ],
  };
};

/**
 * The email telling a client something was shared with them. It is the
 * whole manual for getting in: what was shared, the first sign-in (the
 * button, then choosing a password), signing in after that, and what to do
 * when the link has run out or the password is forgotten. It never carries
 * a password.
 */
const shareEmail = ({
  can,
  hasPassword = false,
  name,
  signsIn = false,
  siteUrl,
  to,
  url,
}: {
  /** What they can do with it, to follow "You can". */
  can: string;
  /** They chose a password already, so there is none to choose now. */
  hasPassword?: boolean;
  name: string;
  /** The button is a one-time sign-in link (clientAuth.ts), not the site. */
  signsIn?: boolean;
  /** The clients' sign-in page, where they come back to (/shared). */
  siteUrl?: string;
  to: string;
  url: string;
}) => {
  const brand = emailBrand(getSite());
  const owner = brand.ownerName;
  const page = siteUrl ?? url;
  const subject = `${owner} shared "${name}" with you`;
  const intro = `${owner} shared "${name}" with you. You can ${can}.`;

  const first = firstSteps({ hasPassword, page, signsIn, to });
  const firstTime = first.steps;
  const firstHeading = first.heading;
  const buttonLabel = first.button;

  const later = `Go to ${page} and sign in with ${to} and your password. It's worth bookmarking.`;
  const help = [
    ...(signsIn
      ? [
          `The button stopped working? It works once, within three days. Go to ${page}, enter ${to} and choose "Email me a sign-in link" to get a new one.`,
        ]
      : []),
    `Forgot your password? Choose "Forgot your password?" on the sign-in page and you'll get an email with a link to choose a new one.`,
    `Still stuck? Let ${owner} know.`,
  ];
  const why = `You're getting this because ${owner} shared work with ${to}. Sign in with that address: it's the one the work is shared with.`;

  const html = emailFrame({
    brand,
    content: [
      `<p ${P}>${escapeHtml(owner)} shared <strong>${escapeHtml(name)}</strong> with you. You can ${escapeHtml(can)}.</p>`,
      `<h3 ${H3}>${escapeHtml(firstHeading)}</h3>`,
      steps(firstTime),
      button(url, buttonLabel),
      `<h3 ${H3}>Signing in after that</h3>`,
      `<p ${P}>${escapeHtml(later)}</p>`,
      `<h3 ${H3}>If something goes wrong</h3>`,
      points(help),
      `<p ${SOFT}>${escapeHtml(why)}</p>`,
    ].join(""),
    kicker: "Shared with you",
    preheader: `You can ${can}.`,
    title: name,
  });
  const numbered = firstTime.map((line, i) => `${i + 1}. ${line}`);
  const text = [
    intro,
    "",
    firstHeading.toUpperCase(),
    ...numbered,
    "",
    `${buttonLabel}: ${url}`,
    "",
    "SIGNING IN AFTER THAT",
    later,
    "",
    "IF SOMETHING GOES WRONG",
    ...help.map((line) => `- ${line}`),
    "",
    why,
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
  input: {
    hasPassword?: boolean;
    kitId: string;
    origin: string;
    signInUrl?: string;
    to: string;
  }
): Promise<ShareEmail> =>
  outcomeOf(async () => {
    const [kit] = (await sql`
      SELECT name FROM brand_kits WHERE id = ${input.kitId} LIMIT 1
    `) as { name: string }[];
    await sendEmail({
      ...brandShareEmail({
        hasPassword: input.hasPassword,
        name: kit?.name || "Your brand",
        signsIn: Boolean(input.signInUrl),
        siteUrl: `${input.origin}/shared`,
        to: input.to,
        url: input.signInUrl ?? `${input.origin}/shared`,
      }),
      to: input.to,
    });
  });

/** Emails a client a recipe was just shared with. */
export const sendRecipeShareEmail = (
  sql: Sql,
  input: {
    hasPassword?: boolean;
    origin: string;
    recipeId: string;
    signInUrl?: string;
    to: string;
  }
): Promise<ShareEmail> =>
  outcomeOf(async () => {
    const [recipe] = (await sql`
      SELECT name FROM recipes WHERE id = ${input.recipeId} LIMIT 1
    `) as { name: string }[];
    await sendEmail({
      ...recipeShareEmail({
        hasPassword: input.hasPassword,
        name: recipe?.name || "A recipe",
        signsIn: Boolean(input.signInUrl),
        siteUrl: `${input.origin}/shared`,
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
    /** They chose a password already (clientPassword.ts). */
    hasPassword?: boolean;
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
        hasPassword: input.hasPassword,
        name: collection?.name || "A collection",
        signsIn: Boolean(input.signInUrl),
        siteUrl: `${input.origin}/shared`,
        to: input.to,
        url: input.signInUrl ?? `${input.origin}/shared`,
      }),
      to: input.to,
    });
  });
