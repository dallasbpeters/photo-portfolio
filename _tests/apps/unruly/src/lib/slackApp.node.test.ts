import { afterEach, beforeEach, expect, it, vi } from "vitest";

import {
  authorizeUrl,
  callbackUrl,
  checkState,
  exchangeCode,
  manifestOf,
  manifestUrl,
  stateFor,
} from "../../../../../apps/unruly/src/lib/slackApp";

/** "Add to Slack": the one-time app, the trip to Slack, and the way back. */

const ORIGIN = "https://unruly.test";
const env = { ...process.env };
beforeEach(() => {
  process.env.BETTER_AUTH_SECRET = "test-secret-for-state";
});
afterEach(() => {
  process.env = { ...env };
  vi.unstubAllGlobals();
});

it("makes the Slack app with this site's callback and one scope", () => {
  const manifest = manifestOf(ORIGIN);
  expect(manifest.oauth_config.redirect_urls).toEqual([
    "https://unruly.test/api/slack/callback",
  ]);
  expect(manifest.oauth_config.scopes.bot).toEqual(["incoming-webhook"]);
  // Slack refuses bot scopes without a bot user.
  expect(manifest.features.bot_user.display_name).toBe("Unruly Authors");
  expect(manifest.display_information.description.length).toBeLessThanOrEqual(
    140
  );
  const url = new URL(manifestUrl(ORIGIN));
  expect(url.searchParams.get("new_app")).toBe("1");
  expect(JSON.parse(url.searchParams.get("manifest_json") ?? "")).toEqual(
    manifest
  );
});

it("asks Slack for a channel's webhook, coming back here", () => {
  const url = new URL(authorizeUrl("123.456", ORIGIN, "s"));
  expect(url.origin).toBe("https://slack.com");
  expect(url.searchParams.get("scope")).toBe("incoming-webhook");
  expect(url.searchParams.get("redirect_uri")).toBe(callbackUrl(ORIGIN));
  expect(url.searchParams.get("state")).toBe("s");
});

it("takes back only its own state, for the same admin, in time", () => {
  const now = 1_000_000;
  const state = stateFor("admin-1", now);
  expect(checkState(state, "admin-1", now + 1000)).toBe(true);
  expect(checkState(state, "admin-2", now + 1000)).toBe(false);
  expect(checkState(state, "admin-1", now + 16 * 60 * 1000)).toBe(false);
  expect(checkState(`${state}x`, "admin-1", now + 1000)).toBe(false);
  expect(checkState("admin-1.99999999999999.abc", "admin-1", now)).toBe(false);
});

it("turns Slack's code into the channel's webhook address", async () => {
  const sent: string[] = [];
  vi.stubGlobal("fetch", (_url: string, init: RequestInit) => {
    sent.push(String(init.body));
    return Promise.resolve(
      Response.json({
        incoming_webhook: {
          channel: "#marketing",
          url: "https://hooks.slack.com/services/T/B/x",
        },
        ok: true,
        team: { name: "Unruly" },
      })
    );
  });
  const channel = await exchangeCode(
    { clientId: "id", clientSecret: "secret" },
    "code-1",
    ORIGIN
  );
  expect(channel).toEqual({
    channel: "#marketing",
    team: "Unruly",
    url: "https://hooks.slack.com/services/T/B/x",
  });
  expect(sent[0]).toContain("code=code-1");
  expect(sent[0]).toContain(
    `redirect_uri=${encodeURIComponent(callbackUrl(ORIGIN))}`
  );
});

it("says in plain words when the app is only for its own workspace", async () => {
  vi.stubGlobal("fetch", () =>
    Promise.resolve(
      Response.json({
        error: "invalid_team_for_non_distributed_app",
        ok: false,
      })
    )
  );
  await expect(
    exchangeCode({ clientId: "id", clientSecret: "s" }, "c", ORIGIN)
  ).rejects.toThrow("works only in the workspace it was made in");
});
