/** A comment pinned on a library asset, or a reply in its thread (api/_lib/assetComments.ts). */
export interface AssetComment {
  /** The clip's time, in seconds, for a comment on a moment in a video. */
  at: number | null;
  author: string;
  body: string;
  createdAt: string;
  id: string;
  parentId: string | null;
  resolved: boolean;
  url: string;
  /** Where the pin sits, as shares of the picture's width and height. */
  x: number | null;
  y: number | null;
}
