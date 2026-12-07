/**
 * Mail, sent through Resend's API. Without RESEND_API_KEY nothing is sent
 * and nothing fails: a local copy of the app, or a preview, stays quiet.
 * A failed send is logged and never stops the thing that asked for it — a
 * person is still added, a draft still saved.
 */

const RESEND_URL = "https://api.resend.com/emails";
const DEFAULT_FROM = "Unruly Authors <unruly@dallaspeters.com>";

export interface Email {
  /** The one thing to do, drawn as a button. */
  action?: { label: string; url: string };
  /** A plain paragraph per line; links are written out in full. */
  lines: string[];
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

/** Plain HTML that reads the same in every mail app: no images, no CSS files. */
export const htmlOf = ({ action, lines }: Pick<Email, "action" | "lines">) => {
  const paragraphs = lines
    .map(
      (line) =>
        `<p style="margin:0 0 16px;font:16px/1.5 -apple-system,system-ui,sans-serif;color:#041045">${escapeHtml(line)}</p>`
    )
    .join("");
  const button = action
    ? `<p style="margin:24px 0"><a href="${escapeHtml(action.url)}" style="display:inline-block;padding:12px 20px;background:#041045;color:#ffffff;font:600 15px -apple-system,system-ui,sans-serif;text-decoration:none">${escapeHtml(action.label)}</a></p>`
    : "";
  return `<!doctype html><html><body style="margin:0;padding:32px 24px;background:#ffffff"><div style="max-width:560px">${paragraphs}${button}<p style="margin:32px 0 0;font:13px/1.5 -apple-system,system-ui,sans-serif;color:#5b6170">Unruly Authors</p></div></body></html>`;
};

export const textOf = ({ action, lines }: Pick<Email, "action" | "lines">) =>
  [...lines, ...(action ? [`${action.label}: ${action.url}`] : [])].join(
    "\n\n"
  );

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
        html: htmlOf(email),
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
