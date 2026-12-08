/** A draft and a profile as the screens use them (the database rows, plain). */

export type DraftStatus = "draft" | "in-review" | "posted";

export interface Draft {
  angle: string;
  id: string;
  postedAt: string | null;
  status: DraftStatus;
  storyId: string;
  storyTitle: string;
  /** Plain text, as LinkedIn takes it: paragraphs split by blank lines. */
  text: string;
  updatedAt: string;
}

export interface Profile {
  delivery: "email" | "slack" | "app";
  deliveryTime: string;
  email: string;
  /** The person's own news feeds, on top of the company's source. */
  feeds: string[];
  name: string;
  /** Words that must never appear in a post: names, products, prices. */
  never: string[];
  role: string;
  topics: string[];
  voiceSamples: string;
}

export const DEFAULT_TOPICS = [
  "Robotics and automation",
  "Warehousing",
  "Manufacturing",
];
