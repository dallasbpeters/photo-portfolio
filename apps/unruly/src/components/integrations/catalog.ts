import type { IntegrationKind } from "@/app/integration-actions";
import type { HookEvent } from "@/lib/hookEvents";

/**
 * The tools the app connects to, as the Integrations page shows them: what
 * each does, the steps to get its address (in the tool's own words), and
 * which updates it starts with.
 */

export interface Integration {
  addressLabel: string;
  blurb: string;
  defaults: HookEvent[];
  help: { label: string; url: string };
  kind: IntegrationKind;
  name: string;
  nameHint: string;
  placeholder: string;
  steps: string[];
}

export const CATALOG: Integration[] = [
  {
    addressLabel: "Slack webhook URL",
    blurb:
      "Post updates to a Slack channel: posts waiting for review, posts that went out, people who joined.",
    defaults: ["draft.in_review", "draft.posted", "user.created"],
    help: {
      label: "Slack's guide to incoming webhooks",
      url: "https://api.slack.com/messaging/webhooks",
    },
    kind: "slack",
    name: "Slack",
    nameHint: "#marketing",
    placeholder: "https://hooks.slack.com/services/…",
    steps: [
      "In Slack, create an app for your workspace, then turn on Incoming Webhooks.",
      "Click Add New Webhook, and choose the channel.",
      "Copy the webhook URL, and paste it below.",
    ],
  },
  {
    addressLabel: "Workflow address",
    blurb:
      "Post updates to a Microsoft Teams channel, as a card with a button to the post.",
    defaults: ["draft.in_review", "draft.posted", "user.created"],
    help: {
      label: "Microsoft's guide to Teams workflows",
      url: "https://support.microsoft.com/office/create-incoming-webhooks-with-workflows-for-microsoft-teams-8ae491c7-0394-4861-ba59-055e33f75498",
    },
    kind: "teams",
    name: "Microsoft Teams",
    nameHint: "Marketing › General",
    placeholder: "https://…logic.azure.com/…",
    steps: [
      "In Teams, open the channel's ••• menu, then Workflows.",
      'Choose "Post to a channel when a webhook request is received", and finish it.',
      "Copy the address the workflow gives you, and paste it below.",
    ],
  },
  {
    addressLabel: "Webhook address",
    blurb:
      "Start a Zap in Zapier, a scenario in Make, or anything else that takes a webhook, each time something happens.",
    defaults: ["draft.posted"],
    help: {
      label: "Zapier's webhooks",
      url: "https://zapier.com/apps/webhook/integrations",
    },
    kind: "webhook",
    name: "Zapier, Make and others",
    nameHint: "Zapier: posts to Notion",
    placeholder: "https://hooks.zapier.com/hooks/catch/…",
    steps: [
      "In Zapier, start a Zap with Webhooks by Zapier › Catch Hook. In Make, add a Custom webhook.",
      "Copy the address it gives you, and paste it below.",
      "Each message is signed, so your tool can check it came from here.",
    ],
  },
];
