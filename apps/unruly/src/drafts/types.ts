/** A draft and a profile as the screens use them (the database rows, plain). */

/** "scheduled": set to go out on its own, through Zernio, at scheduledFor. */
export type DraftStatus = "draft" | "in-review" | "scheduled" | "posted";

/** Where a post goes out; each opens its own post box. */
export type PostPlace = "linkedin" | "substack";

export interface Draft {
  angle: string;
  id: string;
  /** Why sending it failed, until it is tried again. */
  postError: string | null;
  postedAt: string | null;
  /** When the author last opened LinkedIn or Substack to post it. */
  postOpenedAt: string | null;
  postOpenedOn: PostPlace | null;
  /** The post itself, once out. */
  postUrl: string | null;
  /** When it is set to go out on its own. */
  scheduledFor: string | null;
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
  /** Regular posting times, the queue (drafts/calendar.ts). */
  postSlots: { day: number; time: string }[];
  role: string;
  topics: string[];
  voiceSamples: string;
}

export const DEFAULT_TOPICS = [
  "Robotics and automation",
  "Warehousing",
  "Manufacturing",
];
