import type { LogoEntry } from "./brandKit.js";

/**
 * The logos a kit save gave a new file: each pair of old and new address.
 * A logo is the same logo when it keeps its linked component, or else its
 * name (a name used once on each side): its file changing is an update,
 * not a new logo, so the new file must reach every copy of the old one.
 */
export const changedLogos = (
  before: LogoEntry[],
  after: LogoEntry[]
): [string, string][] => {
  const once = (list: LogoEntry[], label: string) =>
    list.filter((l) => l.label === label).length === 1;
  const pairs: [string, string][] = [];
  for (const was of before) {
    const now =
      (was.componentId
        ? after.find((l) => l.componentId === was.componentId)
        : undefined) ??
      (once(before, was.label) && once(after, was.label)
        ? after.find((l) => l.label === was.label)
        : undefined);
    // Still in use by another logo, the old file stays where it is.
    const kept = after.some((l) => l.url === was.url);
    if (now?.url && was.url && now.url !== was.url && !kept) {
      pairs.push([was.url, now.url]);
    }
  }
  return pairs;
};

/**
 * A board item with every old logo address swapped for its new one, or the
 * same item when it holds none. The address can be anywhere in it: a
 * picture's url, a Studio setting, a component's property.
 */
export const withLogoUrls = <T extends object>(
  item: T,
  pairs: [string, string][]
): T => {
  const text = JSON.stringify(item);
  let next = text;
  for (const [from, to] of pairs) {
    next = next.split(from).join(to);
  }
  return next === text ? item : (JSON.parse(next) as T);
};
