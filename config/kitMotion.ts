/**
 * A brand kit's motion: animations that belong to the brand. Each one is a
 * page that plays it (an animated SVG, or an embed such as Pretex[t]'s folder
 * story) or a Rive file, which the guide plays itself. The kit stores a link,
 * not the animation, so the animation stays where it is built and the guide
 * plays the live version.
 */

/** Which part of a Rive file to play, and in which colors. */
export interface KitRive {
  /** The wide artboard, spelled as in the file, such as "intro/Hero". */
  artboard: string;
  /** Written into the file's background color. Six-digit hex. */
  background?: string;
  /** Written into the file's feature color. Six-digit hex. */
  color?: string;
  /** The .riv to download, when it is a smaller file than the one played. */
  file?: string;
  /** The narrow artboard, shown where there is little room. */
  phone?: string;
  /** Empty plays "Main", or the artboard's first state machine. */
  stateMachine?: string;
}

export interface KitMotion {
  /** How tall to show it, in px. Its page fills the width. */
  height: number;
  id: string;
  label: string;
  /** One or two sentences: what it shows, and where it is used. */
  note: string;
  /** Set when `url` is a Rive file. */
  rive?: KitRive;
  url: string;
}

export const MAX_MOTION = 24;
export const MOTION_HEIGHT = { default: 520, max: 900, min: 160 } as const;

const MAX_LABEL = 80;
const MAX_NOTE = 400;
const MAX_BOARD_NAME = 120;
const ID = /^[\w-]{1,64}$/;
const HEX = /^#[0-9a-f]{6}$/i;
const RIVE_FILE = /\.riv$/i;

const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

/** Only web pages: a `javascript:` or `data:` link never reaches a frame. */
export const isMotionUrl = (value: string): boolean => {
  try {
    const { protocol } = new URL(value);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
};

/** A link straight to a .riv file, which a frame would only download. */
export const isRiveUrl = (value: string): boolean =>
  isMotionUrl(value) && RIVE_FILE.test(new URL(value).pathname);

/** The Rive part of an entry, or null when there is no artboard to play. */
const cleanRive = (value: unknown): KitRive | null => {
  const e = (value ?? {}) as Record<string, unknown>;
  const artboard = text(e.artboard, MAX_BOARD_NAME);
  if (!artboard) {
    return null;
  }
  const phone = text(e.phone, MAX_BOARD_NAME);
  const stateMachine = text(e.stateMachine, MAX_BOARD_NAME);
  const file = text(e.file, 2000);
  const hex = (color: unknown) =>
    typeof color === "string" && HEX.test(color) ? color.toLowerCase() : null;
  const background = hex(e.background);
  const color = hex(e.color);
  return {
    artboard,
    ...(background ? { background } : {}),
    ...(color ? { color } : {}),
    ...(isRiveUrl(file) ? { file } : {}),
    ...(phone ? { phone } : {}),
    ...(stateMachine ? { stateMachine } : {}),
  };
};

export const newMotionId = () =>
  `motion-${Math.random().toString(36).slice(2, 10)}`;

export function cleanKitMotion(value: unknown): KitMotion[] {
  const seen = new Set<string>();
  const out: KitMotion[] = [];
  for (const item of Array.isArray(value) ? value : []) {
    const e = (item ?? {}) as Record<string, unknown>;
    const url = text(e.url, 2000);
    if (!isMotionUrl(url)) {
      continue;
    }
    let id = typeof e.id === "string" && ID.test(e.id) ? e.id : newMotionId();
    while (seen.has(id)) {
      id = newMotionId();
    }
    seen.add(id);
    const height = Number(e.height);
    const rive = isRiveUrl(url) ? cleanRive(e.rive) : null;
    out.push({
      height: Number.isFinite(height)
        ? Math.round(
            Math.min(Math.max(height, MOTION_HEIGHT.min), MOTION_HEIGHT.max)
          )
        : MOTION_HEIGHT.default,
      id,
      label: text(e.label, MAX_LABEL),
      note: text(e.note, MAX_NOTE),
      ...(rive ? { rive } : {}),
      url,
    });
    if (out.length === MAX_MOTION) {
      break;
    }
  }
  return out;
}
