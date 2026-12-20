/** The section name logo comments are filed under in brand_kit_comments. */
export const LOGO_COMMENT_SECTION = "Logo selection";

/** A logo the studio made available for a client's review. */
export interface BrandLogoOption {
  active: boolean;
  id: string;
  label: string;
  rating: number | null;
  ratingAverage: number | null;
  ratingCount: number;
  selected: boolean;
  selectionCount: number;
  sortOrder: number;
  url: string;
}

/** A comment on one option; `anchor` is the option's id. */
export interface BrandLogoComment {
  anchor: string;
  author: string;
  body: string;
  createdAt: string;
  id: string;
  kitId: string;
  kitName: string;
  parentId: string | null;
  resolved: boolean;
  section: string;
}

export interface BrandLogoSelection {
  comments: BrandLogoComment[];
  options: BrandLogoOption[];
}
