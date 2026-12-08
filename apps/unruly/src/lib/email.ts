/**
 * Mail, sent through Resend's API. Without RESEND_API_KEY nothing is sent
 * and nothing fails: a local copy of the app, or a preview, stays quiet.
 * A failed send is logged and never stops the thing that asked for it — a
 * person is still added, a draft still saved.
 */

const SCHEME = /^https?:\/\//;
const RESEND_URL = "https://api.resend.com/emails";
const DEFAULT_FROM = "Unruly Authors <unruly@dallaspeters.com>";

export interface Email {
  /** The one thing to do, drawn as a button. */
  action?: { label: string; url: string };
  /** A small red label above the heading: "Welcome", "For review". */
  eyebrow?: string;
  /** The headline, in the brand's condensed capitals. */
  heading?: string;
  /** A plain paragraph per line; links are written out in full. */
  lines: string[];
  /** Numbered first steps, under the paragraphs. */
  steps?: string[];
  subject: string;
  to: string | string[];
}

export type Sent = { sent: true; id: string } | { sent: false; why: string };

const ESCAPES: Record<string, string> = {
  "'": "&#39;",
  '"': "&quot;",
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
};
const UNSAFE = /[&<>"']/g;

export const escapeHtml = (text: string) =>
  text.replace(UNSAFE, (c) => ESCAPES[c] ?? c);

/**
 * The brand kit's colours, as plain hex: mail apps don't read CSS
 * variables. Ink and paper are the kit's button-primary; the line is its
 * card border; the red is its tabs' indicator.
 */
const INK = "#0b1112";
const PAPER = "#f6efdf";
const LINE = "#9e9a92";
const RED = "#c63b2e";
const MUTED = "#6a665c";
/** The kit's faces where the mail app loads them; safe faces where not. */
const DISPLAY =
  "Oswald,'Arial Narrow','Helvetica Neue Condensed',Arial,sans-serif";
const TEXT =
  "'Public Sans',-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";
const FONTS =
  "https://fonts.googleapis.com/css2?family=Oswald:wght@600&family=Public+Sans:wght@400;600&display=swap";

const paragraph = (line: string) =>
  `<p style="margin:0 0 16px;font-family:${TEXT};font-size:16px;line-height:1.6;color:${INK}">${escapeHtml(line)}</p>`;

const stepsHtml = (steps: string[]) =>
  steps.length
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="margin:8px 0 8px;border-top:1px solid ${LINE}">${steps
        .map(
          (step, i) =>
            `<tr><td valign="top" style="width:40px;padding:14px 0;border-bottom:1px solid ${LINE};font-family:${DISPLAY};font-size:22px;font-weight:600;line-height:1;color:${RED}">${i + 1}</td><td style="padding:14px 0;border-bottom:1px solid ${LINE};font-family:${TEXT};font-size:15px;line-height:1.5;color:${INK}">${escapeHtml(step)}</td></tr>`
        )
        .join("")}</table>`
    : "";

/** A button every mail app draws: a table cell, not CSS on a link alone. */
const buttonHtml = (action: { label: string; url: string }) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 4px"><tr><td style="background:${INK};border-radius:4px"><a href="${escapeHtml(action.url)}" style="display:inline-block;padding:14px 26px;font-family:${TEXT};font-size:15px;font-weight:600;line-height:1;color:${PAPER};text-decoration:none;border-radius:4px">${escapeHtml(action.label)} &rarr;</a></td></tr></table>`;

/**
 * The email in the brand: the kit's logo, in its own dark box, over a
 * paper card with the kit's grey border and a red top edge, holding the
 * headline, the words, any steps and the button. Tables and inline styles only, so Outlook and
 * Gmail draw it as Apple Mail does. The logo comes from the kit as it is
 * now (app/api/brand-kit/logo).
 */
export const htmlOf = (
  email: Pick<
    Email,
    "action" | "eyebrow" | "heading" | "lines" | "steps" | "subject"
  >,
  appUrl = ""
) => {
  const logo = `${appUrl}/api/brand-kit/logo`;
  const preheader = escapeHtml(
    email.lines.find((l) => !l.startsWith("Hi ")) ?? email.subject
  );
  const eyebrow = email.eyebrow
    ? `<p style="margin:0 0 10px;font-family:${TEXT};font-size:12px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;color:${RED}">${escapeHtml(email.eyebrow)}</p>`
    : "";
  const heading = email.heading
    ? `<h1 style="margin:0 0 20px;font-family:${DISPLAY};font-size:34px;font-weight:600;line-height:1.05;letter-spacing:0.01em;text-transform:uppercase;color:${INK}">${escapeHtml(email.heading)}</h1><div style="width:56px;height:4px;margin:0 0 24px;background:${RED};font-size:0;line-height:0">&nbsp;</div>`
    : "";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light"><title>${escapeHtml(email.subject)}</title><link href="${FONTS}" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:${PAPER};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${PAPER}">${preheader}</div>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background:${PAPER}"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:600px">
<tr><td style="padding:0 0 20px"><a href="${escapeHtml(appUrl || "#")}" style="text-decoration:none"><img src="${logo}" width="140" height="72" alt="Unruly Authors" style="display:block;border:0;width:140px;height:72px;border-radius:4px"></a></td></tr>
<tr><td style="background:${PAPER};border:1px solid ${LINE};border-top:4px solid ${RED};border-radius:8px;padding:36px 32px 32px">
${eyebrow}${heading}${email.lines.map(paragraph).join("")}${stepsHtml(email.steps ?? [])}${email.action ? buttonHtml(email.action) : ""}
</td></tr>
<tr><td style="padding:20px 4px 0;font-family:${TEXT};font-size:12px;line-height:1.6;color:${MUTED}">Unruly Authors, an Unruly Chain product. You get this email because you have an account${appUrl ? ` at <a href="${escapeHtml(appUrl)}" style="color:${MUTED}">${escapeHtml(appUrl.replace(SCHEME, ""))}</a>` : ""}.</td></tr>
</table></td></tr></table>
</body></html>`;
};

export const textOf = ({
  action,
  heading,
  lines,
  steps,
}: Pick<Email, "action" | "heading" | "lines" | "steps">) =>
  [
    ...(heading ? [heading.toUpperCase()] : []),
    ...lines,
    ...(steps?.length
      ? [steps.map((s, i) => `${i + 1}. ${s}`).join("\n")]
      : []),
    ...(action ? [`${action.label}: ${action.url}`] : []),
  ].join("\n\n");

/** The app's own address, as sign-in works it out (lib/auth baseURL). */
export const appOrigin = () => {
  const own = process.env.BETTER_AUTH_URL;
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return own || (vercel ? `https://${vercel}` : "http://localhost:5190");
};

export async function sendEmail(email: Email): Promise<Sent> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    return { sent: false, why: "RESEND_API_KEY is not set" };
  }
  const to = (Array.isArray(email.to) ? email.to : [email.to]).filter(Boolean);
  if (!to.length) {
    return { sent: false, why: "no one to send to" };
  }
  try {
    const response = await fetch(RESEND_URL, {
      body: JSON.stringify({
        from: process.env.UNRULY_EMAIL_FROM || DEFAULT_FROM,
        html: htmlOf(email, appOrigin()),
        subject: email.subject,
        text: textOf(email),
        to,
      }),
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      method: "POST",
    });
    const body = (await response.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
    };
    if (!(response.ok && body.id)) {
      const why = body.message ?? `Resend answered ${response.status}`;
      console.error(`Email "${email.subject}" not sent: ${why}`);
      return { sent: false, why };
    }
    return { id: body.id, sent: true };
  } catch (e) {
    const why = e instanceof Error ? e.message : "Resend could not be reached";
    console.error(`Email "${email.subject}" not sent: ${why}`);
    return { sent: false, why };
  }
}
