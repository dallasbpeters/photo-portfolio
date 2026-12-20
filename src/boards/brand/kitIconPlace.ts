import type { PaletteEntry } from "../../../config/brandKit.js";
import {
  type KitIcon,
  type KitIconSet,
  kitIconSvg,
} from "../../../config/kitIcons.js";
import { guideColors } from "../../components/brandGuide/guideTheme";
import { getAuthToken, uploadPath } from "../../services/portfolioService";
import { uploadSvgText } from "../../services/svgUpload";
import { svgDataUrl } from "../svgEditor/newSvg";

/**
 * A brand kit's icon, ready to go on the board: drawn in the kit's own ink
 * and accent (the same colors its guide shows), as an SVG item.
 *
 * An icon is a few hundred bytes, so it usually travels inside the item as a
 * data address, like a new blank SVG does. The board keeps at most
 * MAX_ITEM_URL characters of an item's address, so an icon too big for that
 * is stored in the blob store first and placed by its stored address.
 */

/** What the icon will sit on: the kit's paper, or its ink. */
export type IconGround = "light" | "dark";

/** How big an icon lands on the board, a side, in canvas units. */
export const ICON_PLACED_SIDE = 120;

/** The longest address a board item keeps (api/_lib/boardItemParse.ts). */
const MAX_ITEM_URL = 2000;

/** The kit's ink, paper and accent, as its guide works them out. */
export const iconColors = (
  palette: PaletteEntry[]
): { accent: string; ink: string; paper: string } => {
  const colors = guideColors(palette);
  return {
    accent: colors["--guide-accent"],
    ink: colors["--guide-ink"],
    paper: colors["--guide-bg"],
  };
};

/**
 * One icon as an SVG file. On a dark ground the line is the kit's paper; the
 * accent stays the icon's own color either way, as the kit's rules ask.
 */
export const kitIconFile = (
  set: KitIconSet,
  icon: KitIcon,
  palette: PaletteEntry[],
  ground: IconGround
): string => {
  const { accent, ink, paper } = iconColors(palette);
  return kitIconSvg(
    set,
    icon,
    ground === "dark" ? paper : ink,
    icon.color ?? accent,
    ICON_PLACED_SIDE
  );
};

/** The icon as a data address, or null when it is too long to keep. */
export const inlineIconUrl = (svg: string): string | null => {
  const url = svgDataUrl(svg);
  return url.length <= MAX_ITEM_URL ? url : null;
};

/** Stored addresses, by the SVG they hold, so one icon is stored once. */
const stored = new Map<string, Promise<string>>();
const storedNow = new Map<string, string>();

/**
 * Where the icon can be placed from: its data address, or for a long one the
 * address it was stored at. Call it ahead of a drag (on hover) so a long
 * icon's address is ready by the time it is dropped.
 */
export const iconUrl = (svg: string): Promise<string> => {
  const inline = inlineIconUrl(svg);
  if (inline) {
    return Promise.resolve(inline);
  }
  const pending = stored.get(svg);
  if (pending) {
    return pending;
  }
  const upload = uploadSvgText(svg, getAuthToken(), uploadPath()).then(
    (url) => {
      storedNow.set(svg, url);
      return url;
    },
    (err: unknown) => {
      stored.delete(svg);
      throw err;
    }
  );
  stored.set(svg, upload);
  return upload;
};

/** The address a drag can carry right now, or null while it is stored. */
export const iconUrlNow = (svg: string): string | null =>
  inlineIconUrl(svg) ?? storedNow.get(svg) ?? null;
