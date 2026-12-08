"use server";
import { requireUser } from "@/lib/auth";
import { clientFor, issueCode } from "@/lib/oauth";
import { captureServerEvent } from "@/lib/posthog-server";

/**
 * The consent page's two buttons. Each answers with where to send the
 * browser: back to the app, with a code or with "access_denied".
 */

export interface ConsentRequest {
  challenge: string;
  clientId: string;
  redirectUri: string;
  state: string | null;
}

const back = (redirectUri: string, params: Record<string, string | null>) => {
  const url = new URL(redirectUri);
  for (const [key, value] of Object.entries(params)) {
    if (value) {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
};

export async function allowApp(asked: ConsentRequest): Promise<string> {
  const me = await requireUser();
  // Checked again: the page's hidden values came back from the browser.
  await clientFor(asked.clientId, asked.redirectUri);
  const code = await issueCode({
    challenge: asked.challenge,
    clientId: asked.clientId,
    redirectUri: asked.redirectUri,
    userId: me.id,
  });
  await captureServerEvent(me.id, "claude_connector_allowed");
  return back(asked.redirectUri, { code, state: asked.state });
}

export async function denyApp(asked: ConsentRequest): Promise<string> {
  await requireUser();
  await clientFor(asked.clientId, asked.redirectUri);
  return back(asked.redirectUri, {
    error: "access_denied",
    state: asked.state,
  });
}
