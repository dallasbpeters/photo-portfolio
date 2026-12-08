/**
 * What happened, in one sentence, for a person reading a channel: what
 * Slack and Teams show. Plain data in, plain words out.
 */

type Data = Record<string, unknown>;

const str = (v: unknown) => (typeof v === "string" ? v : "");
const nameOf = (v: unknown) =>
  v && typeof v === "object" ? str((v as Data).name) : "";

export interface HookMessage {
  link?: { label: string; url: string };
  text: string;
}

export const messageFor = (event: string, data: Data): HookMessage => {
  const title = str(data.storyTitle);
  const url = str(data.url);
  const author = nameOf(data.author) || "An author";
  const by = nameOf(data.by) || "An admin";
  const open = url ? { label: "Open the post", url } : undefined;
  switch (event) {
    case "draft.in_review":
      return {
        link: open,
        text: `${author} sent a post for review: "${title}".`,
      };
    case "draft.posted":
      return { link: open, text: `${author} posted about "${title}".` };
    case "draft.approved":
      return {
        link: open,
        text: `${by} approved ${author}'s post: "${title}".`,
      };
    case "draft.sent_back": {
      const note = str(data.note).trim();
      return {
        link: open,
        text: `${by} sent ${author}'s post back: "${title}".${note ? ` Note: ${note}` : ""}`,
      };
    }
    case "user.created":
      return {
        text: `${str(data.name) || str(data.email)} joined Unruly Authors.`,
      };
    default:
      return {
        text: "Unruly Authors is connected. Updates you chose will show here.",
      };
  }
};

/** Slack's incoming webhook: text, with the link as Slack writes links. */
export const slackBody = ({ link, text }: HookMessage) => ({
  text: link ? `${text} <${link.url}|${link.label}>` : text,
  unfurl_links: false,
});

/** Teams (Workflows "post to a channel when a webhook is received"). */
export const teamsBody = ({ link, text }: HookMessage) => ({
  attachments: [
    {
      content: {
        $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
        actions: link
          ? [{ title: link.label, type: "Action.OpenUrl", url: link.url }]
          : [],
        body: [{ text, type: "TextBlock", wrap: true }],
        type: "AdaptiveCard",
        version: "1.4",
      },
      contentType: "application/vnd.microsoft.card.adaptive",
    },
  ],
  type: "message",
});
