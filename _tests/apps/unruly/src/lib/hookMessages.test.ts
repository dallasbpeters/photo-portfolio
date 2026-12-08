import { expect, it } from "vitest";
import {
  messageFor,
  slackBody,
  teamsBody,
} from "../../../../../apps/unruly/src/lib/hookMessages";

/** Slack and Teams get a sentence a person can read, with a link. */

const DRAFT = {
  author: { name: "Ada" },
  storyTitle: "Cobots at scale",
  url: "https://app.example/drafts/1",
};

it("says what happened, in words", () => {
  expect(messageFor("draft.in_review", DRAFT).text).toBe(
    'Ada sent a post for review: "Cobots at scale".'
  );
  expect(
    messageFor("draft.sent_back", {
      ...DRAFT,
      by: { name: "Bo" },
      note: "Shorter.",
    }).text
  ).toBe('Bo sent Ada\'s post back: "Cobots at scale". Note: Shorter.');
  expect(messageFor("user.created", { name: "Cy" }).text).toBe(
    "Cy joined Unruly Authors."
  );
  expect(messageFor("ping", {}).text).toContain("connected");
});

it("writes Slack's link form, and a Teams card with a button", () => {
  const message = messageFor("draft.posted", DRAFT);
  expect(slackBody(message).text).toBe(
    'Ada posted about "Cobots at scale". <https://app.example/drafts/1|Open the post>'
  );
  const [attachment] = teamsBody(message).attachments;
  const card = attachment.content;
  expect(card.body[0].text).toBe('Ada posted about "Cobots at scale".');
  expect(card.actions[0]).toMatchObject({
    type: "Action.OpenUrl",
    url: "https://app.example/drafts/1",
  });
});
