import type { LogoEntry } from "./brandKit.ts";

/**
 * The brand's chosen logo, one for a light ground and one for a dark one.
 *
 * The choice is a mark on the logo itself (LogoEntry.chosenFor), not a copy
 * of its picture: a logo's picture is replaced when it is edited, redrawn or
 * relinked, and the mark goes with it. Everything that places the kit's logo
 * (layouts, the guide, signatures, previews) asks here, so choosing another
 * logo changes all of them.
 *
 * Kits that have chosen nothing still work: the old guesses from the logo's
 * name ("white", "reverse", "light") stand in.
 */

export type Ground = "light" | "dark";
export type ChosenFor = Ground | "both";

const ON_DARK = /on[ -]?dark|white|reverse|knock/i;
const ON_LIGHT = /light|primary|default/i;

const isChosen = (logo: LogoEntry, ground: Ground) =>
  logo.chosenFor === ground || logo.chosenFor === "both";

const groundsOf = (logo: LogoEntry): Ground[] => {
  if (logo.chosenFor === "both") {
    return ["light", "dark"];
  }
  return logo.chosenFor ? [logo.chosenFor] : [];
};

/** A stored mark, checked. */
export const cleanChosenFor = (value: unknown): ChosenFor | undefined =>
  value === "light" || value === "dark" || value === "both" ? value : undefined;

/** At most one logo chosen per ground: the first mark wins, later ones drop. */
export const oneChoiceEach = (logos: LogoEntry[]): LogoEntry[] => {
  const taken = new Set<Ground>();
  return logos.map((logo) => {
    if (!logo.chosenFor) {
      return logo;
    }
    const kept = groundsOf(logo).filter((ground) => !taken.has(ground));
    for (const ground of kept) {
      taken.add(ground);
    }
    const { chosenFor: _dropped, ...rest } = logo;
    if (kept.length === 0) {
      return rest;
    }
    return { ...rest, chosenFor: kept.length === 2 ? "both" : kept[0] };
  });
};

/** The logo the studio chose for a ground, or null when none is chosen. */
export const chosenLogo = (
  logos: readonly LogoEntry[],
  ground: Ground
): LogoEntry | null => logos.find((logo) => isChosen(logo, ground)) ?? null;

/**
 * The logo to place on a ground: the chosen one, else the best guess. A dark
 * ground with no dark logo gets null, so the caller can keep the light one
 * and darken the ground behind it, or say so.
 */
export const logoFor = (
  logos: readonly LogoEntry[],
  ground: Ground
): LogoEntry | null => {
  const chosen = chosenLogo(logos, ground);
  if (chosen) {
    return chosen;
  }
  if (ground === "dark") {
    return logos.find((logo) => ON_DARK.test(logo.label)) ?? null;
  }
  return (
    logos.find(
      (logo) => ON_LIGHT.test(logo.label) && !ON_DARK.test(logo.label)
    ) ??
    logos.find((logo) => !ON_DARK.test(logo.label)) ??
    logos[0] ??
    null
  );
};

/** The picture for a ground, falling back to the light logo on dark. */
export const logoUrlFor = (
  logos: readonly LogoEntry[],
  ground: Ground
): string | null =>
  (logoFor(logos, ground) ?? logoFor(logos, "light"))?.url ?? null;

/**
 * The list with one logo chosen for a ground (or unchosen, when it already
 * was). Any other logo chosen for that ground gives it up.
 */
export const toggleChosen = (
  logos: readonly LogoEntry[],
  index: number,
  ground: Ground
): LogoEntry[] => {
  const target = logos[index];
  if (!target) {
    return [...logos];
  }
  const turningOff = isChosen(target, ground);
  return logos.map((logo, i) => {
    const grounds = new Set<Ground>(groundsOf(logo));
    if (i === index && !turningOff) {
      grounds.add(ground);
    } else {
      grounds.delete(ground);
    }
    const { chosenFor: _old, ...rest } = logo;
    if (grounds.size === 0) {
      return rest;
    }
    return {
      ...rest,
      chosenFor: grounds.size === 2 ? "both" : [...grounds][0],
    };
  });
};

/**
 * A placed logo that follows the brand's choice: a picture on a board or a
 * layer in a design whose config holds `kitLogo`. Choosing another logo for
 * that ground gives every linked copy the new picture (api/_lib/
 * followChosenLogo.ts on save, useKitLogoFollow on an open board).
 */
export interface KitLogoLink {
  /** Set to Auto: the ground follows the colour behind the layer, and the
   *  editor changes `ground` when that colour changes. */
  auto?: true;
  ground: Ground;
  kitId: string;
}

const KIT_ID = /^[\w-]{1,100}$/;

/** The link stored in an item's config, checked, or null. */
export const kitLogoLinkOf = (config: unknown): KitLogoLink | null => {
  const link = (config as { kitLogo?: unknown } | null)?.kitLogo as
    | Record<string, unknown>
    | undefined;
  if (!link || typeof link !== "object") {
    return null;
  }
  const { auto, ground, kitId } = link;
  if (
    !(
      (ground === "light" || ground === "dark") &&
      typeof kitId === "string" &&
      KIT_ID.test(kitId)
    )
  ) {
    return null;
  }
  return auto === true ? { auto, ground, kitId } : { ground, kitId };
};

/**
 * The ground whose logo this picture is, or null. Light first: a dark ground
 * with no logo of its own shows the light one, and that copy is light's.
 */
export const groundOfLogo = (
  logos: readonly LogoEntry[],
  url: string | null | undefined
): Ground | null => {
  if (!url) {
    return null;
  }
  if (url === logoUrlFor(logos, "light")) {
    return "light";
  }
  return url === logoUrlFor(logos, "dark") ? "dark" : null;
};

/** True when the picture is one of the kit's logos, chosen or not. */
export const isKitLogo = (
  logos: readonly LogoEntry[],
  url: string | null | undefined
): boolean => Boolean(url) && logos.some((logo) => logo.url === url);

interface Linkable {
  config?: Record<string, unknown> | null;
  imageUrl?: string | null;
}

/**
 * The item linked to a ground of this kit: its picture and its link. With
 * `auto`, the ground is the one behind the layer and follows it.
 */
export const linkedTo = <T extends Linkable>(
  item: T,
  kitId: string,
  logos: readonly LogoEntry[],
  ground: Ground,
  auto = false
): T => {
  const url = logoUrlFor(logos, ground) ?? item.imageUrl ?? null;
  const kitLogo: KitLogoLink = auto
    ? { auto: true, ground, kitId }
    : { ground, kitId };
  return {
    ...item,
    config: { ...(item.config ?? {}), kitLogo },
    imageUrl: url,
    thumbUrl: url,
  };
};

/** The item as a plain picture again: the link gone, the picture kept. */
export const unlinked = <T extends Linkable>(item: T): T => {
  const { kitLogo: _gone, ...rest } = item.config ?? {};
  return { ...item, config: Object.keys(rest).length > 0 ? rest : null };
};

/**
 * Every picture that shows the kit's light or dark logo, and is not linked
 * yet, linked to that ground: a layout made into layers, a card or a
 * letterhead starts with its logo following the brand's choice.
 */
export const linkKitLogos = <T extends Linkable>(
  items: readonly T[],
  kitId: string,
  logos: readonly LogoEntry[]
): T[] =>
  items.map((item) => {
    if (kitLogoLinkOf(item.config)) {
      return item;
    }
    const ground = groundOfLogo(logos, item.imageUrl);
    return ground
      ? {
          ...item,
          config: { ...(item.config ?? {}), kitLogo: { ground, kitId } },
        }
      : item;
  });

export interface ChosenChange {
  ground: Ground;
  url: string;
}

/** The grounds whose logo picture a save changed, with the new picture. */
export const chosenChanges = (
  before: readonly LogoEntry[],
  after: readonly LogoEntry[]
): ChosenChange[] =>
  (["light", "dark"] as const).flatMap((ground) => {
    const was = logoUrlFor(before, ground);
    const now = logoUrlFor(after, ground);
    return now && now !== was ? [{ ground, url: now }] : [];
  });

const followOne = (
  value: unknown,
  kitId: string,
  changes: readonly ChosenChange[]
): unknown => {
  if (Array.isArray(value)) {
    let changed = false;
    const next = value.map((entry) => {
      const out = followOne(entry, kitId, changes);
      changed ||= out !== entry;
      return out;
    });
    return changed ? next : value;
  }
  if (!value || typeof value !== "object") {
    return value;
  }
  const record = value as Record<string, unknown>;
  let next: Record<string, unknown> | null = null;
  for (const [key, entry] of Object.entries(record)) {
    const out = followOne(entry, kitId, changes);
    if (out !== entry) {
      next ??= { ...record };
      next[key] = out;
    }
  }
  const link = kitLogoLinkOf(record.config);
  const change =
    link?.kitId === kitId
      ? changes.find((c) => c.ground === link.ground)
      : undefined;
  if (change && record.imageUrl !== change.url) {
    next ??= { ...record };
    next.imageUrl = change.url;
    next.thumbUrl = change.url;
  }
  return next ?? value;
};

/**
 * The value with every logo linked to this kit given its ground's new
 * picture: a board item, a design's layers, anything that holds items.
 * The same value back when nothing in it is linked.
 */
export const followChosen = <T>(
  value: T,
  kitId: string,
  changes: readonly ChosenChange[]
): T =>
  changes.length === 0 ? value : (followOne(value, kitId, changes) as T);
