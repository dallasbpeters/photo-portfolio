/**
 * A drop shadow on one board object (a browser window, a picture, a shape,
 * a node), set from its Shadow panel.
 *
 * Kept in the item's `config.shadow`, where opacity already lives, so it saves
 * with the board and needs no column. The save keeps it for every kind
 * (api/_lib/boardItemParse.ts), as it keeps `config.frame`.
 *
 * Dependency-free: the API cleans it, the canvas and the exports draw it.
 */

export interface ItemShadow {
  /** In pixels at 100% zoom. */
  blur: number;
  /** `#rrggbb`. */
  color: string;
  /** 0 to 1. */
  opacity: number;
  /** In pixels; grows (or, negative, shrinks) the shadow before the blur. */
  spread: number;
  x: number;
  y: number;
}

export const SHADOW_PRESETS = [
  {
    id: "s",
    label: "S",
    shadow: { blur: 6, color: "#000000", opacity: 0.16, spread: 0, x: 0, y: 2 },
  },
  {
    id: "m",
    label: "M",
    shadow: {
      blur: 16,
      color: "#000000",
      opacity: 0.2,
      spread: -2,
      x: 0,
      y: 6,
    },
  },
  {
    id: "l",
    label: "L",
    shadow: {
      blur: 32,
      color: "#000000",
      opacity: 0.24,
      spread: -6,
      x: 0,
      y: 14,
    },
  },
  {
    id: "xl",
    label: "XL",
    shadow: {
      blur: 64,
      color: "#000000",
      opacity: 0.3,
      spread: -12,
      x: 0,
      y: 28,
    },
  },
] as const satisfies readonly {
  id: string;
  label: string;
  shadow: ItemShadow;
}[];

export const DEFAULT_ITEM_SHADOW: ItemShadow = SHADOW_PRESETS[1].shadow;

/** Field bounds, shared by the panel's inputs and the cleaner. */
export const SHADOW_BOUNDS = {
  blur: [0, 200],
  opacity: [0, 1],
  spread: [-100, 100],
  x: [-200, 200],
  y: [-200, 200],
} as const;

const HEX6 = /^#[0-9a-f]{6}$/i;

const within = (v: unknown, [min, max]: readonly [number, number]) =>
  typeof v === "number" && Number.isFinite(v)
    ? Math.min(max, Math.max(min, v))
    : null;

/** A shadow as sent or stored, in range; null when it isn't one. */
export const cleanItemShadow = (raw: unknown): ItemShadow | null => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const o = raw as Record<string, unknown>;
  const color =
    typeof o.color === "string" && HEX6.test(o.color)
      ? o.color.toLowerCase()
      : null;
  const blur = within(o.blur, SHADOW_BOUNDS.blur);
  const opacity = within(o.opacity, SHADOW_BOUNDS.opacity);
  const spread = within(o.spread, SHADOW_BOUNDS.spread);
  const x = within(o.x, SHADOW_BOUNDS.x);
  const y = within(o.y, SHADOW_BOUNDS.y);
  if (
    color === null ||
    blur === null ||
    opacity === null ||
    spread === null ||
    x === null ||
    y === null
  ) {
    return null;
  }
  return {
    blur: Math.round(blur),
    color,
    opacity: Math.round(opacity * 100) / 100,
    spread: Math.round(spread),
    x: Math.round(x),
    y: Math.round(y),
  };
};

/** An item's shadow, from its config. */
export const shadowOf = (
  config: Record<string, unknown> | null | undefined
): ItemShadow | null => cleanItemShadow(config?.shadow);

/** The shadow color with its opacity, as CSS. */
export const shadowColorCss = (s: ItemShadow): string => {
  const r = Number.parseInt(s.color.slice(1, 3), 16);
  const g = Number.parseInt(s.color.slice(3, 5), 16);
  const b = Number.parseInt(s.color.slice(5, 7), 16);
  return `rgb(${r} ${g} ${b} / ${s.opacity})`;
};

/** As a CSS box-shadow. */
export const itemShadowCss = (s: ItemShadow): string =>
  `${s.x}px ${s.y}px ${s.blur}px ${s.spread}px ${shadowColorCss(s)}`;

/** As a CSS drop-shadow() filter, which follows a shape's outline (no spread). */
export const itemDropShadowCss = (s: ItemShadow): string =>
  `drop-shadow(${s.x}px ${s.y}px ${s.blur / 2}px ${shadowColorCss(s)})`;

/** The preset a shadow matches, if any, for the panel to show as picked. */
export const presetOf = (s: ItemShadow | null): string | null => {
  if (!s) {
    return "none";
  }
  const match = SHADOW_PRESETS.find((p) =>
    (Object.keys(p.shadow) as (keyof ItemShadow)[]).every(
      (k) => p.shadow[k] === s[k]
    )
  );
  return match?.id ?? null;
};
