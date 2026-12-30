export type SceneName =
  | "approval"
  | "carry"
  | "checks"
  | "claim"
  | "comments"
  | "dashboard"
  | "fill"
  | "fulltext"
  | "gather"
  | "literature"
  | "person"
  | "plan"
  | "proposal"
  | "record"
  | "roles"
  | "searchlog"
  | "source"
  | "trail"
  | "untouched"
  | "upload"
  | "vault";
/**
 * A scene as SVG markup, with the middle of the drawing at 0, 0.
 * `ink` is the card's word color, which its grid is drawn in, faintly.
 * `win` is the part that shows: [left, top, right, bottom].
 */
export type DrawScene = (
  at: number,
  id: string,
  ink: string,
  win: number[]
) => string;
export const SCENES: Record<SceneName, DrawScene>;
