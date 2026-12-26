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
