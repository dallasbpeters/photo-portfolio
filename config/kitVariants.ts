import type { ConceptStyle } from "./conceptStyle.js";

export function groupKitVariants(styles: ConceptStyle[]) {
  const byKind = new Map<ConceptStyle["kind"], ConceptStyle[]>();
  for (const style of styles) {
    const variants = byKind.get(style.kind);
    if (variants) {
      variants.push(style);
    } else {
      byKind.set(style.kind, [style]);
    }
  }
  return Array.from(byKind, ([id, variants]) => ({ id, variants }));
}

type KitGroups = ReturnType<typeof groupKitVariants>;
const SPACES = /\s+/;

/**
 * The groups with only the styles that match: a style whose name or kind
 * holds the search words, of the kind chosen ("all" for any). Groups left
 * empty are dropped.
 */
export const filterKitGroups = (
  groups: KitGroups,
  query: string,
  kind: string,
  labelOf: (kind: ConceptStyle["kind"]) => string
): KitGroups => {
  const words = query.trim().toLowerCase().split(SPACES).filter(Boolean);
  return groups
    .filter((group) => kind === "all" || group.id === kind)
    .map((group) => ({
      ...group,
      variants: group.variants.filter((style) => {
        const text = `${style.name} ${labelOf(style.kind)}`.toLowerCase();
        return words.every((word) => text.includes(word));
      }),
    }))
    .filter((group) => group.variants.length > 0);
};
