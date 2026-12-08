import { sameSecret, signatureOf } from "./secretBox";

/**
 * "Add to Slack": the admin signs in to Slack, picks a channel, and Slack
 * hands back that channel's webhook address (OAuth with the
 * incoming-webhook scope). Nothing to copy or paste.
 *
 * It needs one Slack app, made once: `manifestUrl` opens Slack's "Create an
 * app" page with everything filled in, and its Client ID and Client Secret
 * go on Admin → Integrations (lib/settings, slack.*).
 */

const AUTHORIZE = "https://slack.com/oauth/v2/authorize";
const ACCESS = "https://slack.com/api/oauth.v2.access";
/** How long the trip to Slack and back may take. */
const STATE_MS = 15 * 60 * 1000;

export const callbackUrl = (origin: string) => `${origin}/api/slack/callback`;

/** The app's manifest: its name, and the one thing it may do. */
export const manifestOf = (origin: string) => ({
  display_information: {
    background_color: "#0b1112",
    description:
      "Posts from Unruly Authors to a channel: posts waiting for review, posts that went out, people who joined.",
    name: "Unruly Authors",
  },
  // A bot scope (incoming-webhook) needs a bot user, or Slack refuses the
  // manifest ("We can't translate a manifest with errors").
  features: {
    bot_user: { always_online: false, display_name: "Unruly Authors" },
  },
  oauth_config: {
    redirect_urls: [callbackUrl(origin)],
    scopes: { bot: ["incoming-webhook"] },
  },
  settings: {
    org_deploy_enabled: false,
    socket_mode_enabled: false,
    token_rotation_enabled: false,
  },
});

/** Slack's "Create an app" page, with the manifest filled in. */
export const manifestUrl = (origin: string) =>
  `https://api.slack.com/apps?new_app=1&manifest_json=${encodeURIComponent(
    JSON.stringify(manifestOf(origin))
  )}`;

const STATE_KEY = () => {
  const key = process.env.BETTER_AUTH_SECRET;
  if (!key) {
    throw new Error("BETTER_AUTH_SECRET is not set");
  }
  return key;
};

/**
 * What goes to Slack and comes back: who asked, until when, and where to
 * return, signed, so a link from anywhere else can't add a channel.
 */
export const stateFor = (userId: string, now = Date.now()) => {
  const body = `${userId}.${now + STATE_MS}`;
  return `${body}.${signatureOf(STATE_KEY(), body).slice(7)}`;
};

export const checkState = (
  state: string,
  userId: string,
  now = Date.now()
): boolean => {
  const [id = "", until = "", mac = ""] = state.split(".");
  const body = `${id}.${until}`;
  return (
    id === userId &&
    Number(until) > now &&
    sameSecret(mac, signatureOf(STATE_KEY(), body).slice(7))
  );
};

export const authorizeUrl = (
  clientId: string,
  origin: string,
  state: string
) => {
  const url = new URL(AUTHORIZE);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("scope", "incoming-webhook");
  url.searchParams.set("redirect_uri", callbackUrl(origin));
  url.searchParams.set("state", state);
  return url.toString();
};

export interface SlackChannel {
  /** "#marketing" */
  channel: string;
  team: string;
  url: string;
}

interface AccessAnswer {
  error?: string;
  incoming_webhook?: { channel?: string; url?: string };
  ok?: boolean;
  team?: { name?: string };
}

/** Slack's errors, in plain words. */
const SLACK_ERRORS: Record<string, string> = {
  bad_redirect_uri:
    "The Slack app's Redirect URL doesn't match this site. Make the app again from Admin → Integrations.",
  invalid_client_id:
    "Slack doesn't know that Client ID. Check it on Admin → Integrations.",
  invalid_code: "That sign-in to Slack ran out. Try Add to Slack again.",
  invalid_team_for_non_distributed_app:
    "The Slack app only works in the workspace it was made in. In the app's settings, open Manage Distribution and turn on Public Distribution.",
};

/** Trades Slack's one-time code for the channel's webhook address. */
export const exchangeCode = async (
  config: { clientId: string; clientSecret: string },
  code: string,
  origin: string
): Promise<SlackChannel> => {
  const res = await fetch(ACCESS, {
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code,
      redirect_uri: callbackUrl(origin),
    }),
    method: "POST",
    signal: AbortSignal.timeout(10_000),
  });
  const answer = (await res.json().catch(() => ({}))) as AccessAnswer;
  const url = answer.incoming_webhook?.url;
  if (!(answer.ok && url)) {
    const why = answer.error ?? `Slack answered ${res.status}`;
    throw new Error(SLACK_ERRORS[why] ?? `Slack said no: ${why}.`);
  }
  return {
    channel: answer.incoming_webhook?.channel ?? "",
    team: answer.team?.name ?? "",
    url,
  };
};
