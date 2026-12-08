import type { Story } from "../stories/model";

/**
 * The ways into a post, and the first draft each one starts from. A first
 * draft is a frame, not a finished post: the story's own words, and
 * brackets where only the author knows what goes. Nothing is made up for
 * them; the brackets are checked before posting (checks.ts).
 */

export interface Angle {
  id: string;
  label: string;
  /** What the angle is for, shown on its card. */
  use: string;
}

export const ANGLES: Angle[] = [
  {
    id: "seen",
    label: "Add what I've seen",
    use: "Start from your own work. Add one thing you saw that the story missed.",
  },
  {
    id: "push",
    label: "Push back",
    use: "Say where the story goes too far, and why. Specific and polite.",
  },
  {
    id: "simple",
    label: "Explain it simply",
    use: "Three plain lines a buyer would read to the end.",
  },
];

/** The intel bot's own draft, offered first when the story comes with one. */
export const BOT_ANGLE: Angle = {
  id: "bot",
  label: "Mitch's draft",
  use: "Start from the post the intel bot already wrote, and make it yours.",
};

/** The angles a story offers: the bot's draft first, when there is one. */
export const anglesFor = (story: Story | null): Angle[] =>
  story?.draft ? [BOT_ANGLE, ...ANGLES] : ANGLES;

const SENTENCE_END = /[.!?](\s|$)/;

const firstSentence = (text: string) => {
  const end = text.search(SENTENCE_END);
  return end === -1 ? text : text.slice(0, end + 1);
};

const sourceLine = (story: Story) =>
  story.url
    ? `Source: ${story.title} (${story.url})`
    : `Source: ${story.title}`;

export const firstDraft = (story: Story, angleId: string): string => {
  const lead = firstSentence(story.summary) || story.title;
  switch (angleId) {
    case "bot":
      return story.draft ?? firstDraft(story, "seen");
    case "push":
      return [
        `${story.title}. Worth reading, but I'd be careful with one part.`,
        lead,
        "[Where it goes too far, and what you've seen instead]",
        "[One question you'd ask before believing it]",
        sourceLine(story),
      ].join("\n\n");
    case "simple":
      return [
        `${story.title}, in three lines:`,
        `1. ${lead}`,
        "2. [Why it matters to the people you sell to]",
        "3. [What to watch for next]",
        sourceLine(story),
      ].join("\n\n");
    default:
      return [
        lead,
        "[What you've seen in your own work that the story leaves out]",
        "[What it means for someone in your buyer's seat]",
        "[A question to end on]",
        sourceLine(story),
      ].join("\n\n");
  }
};
