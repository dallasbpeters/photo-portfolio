import type { ReactNode } from "react";
import { PageSection } from "./PageSection";

/**
 * A Stage card's settings in groups, in the order they are reached for:
 * its words first (open), then its picture and background, its type and
 * color, its layout (folded), its slot last. Keys none of these name go in
 * Layout, so a new setting is never lost. (The settings are stored sorted
 * by name, which read Blocks across before Title.)
 */
const GROUPS: { keys: string[]; open: boolean; title: string }[] = [
  {
    keys: [
      "sectionTitle",
      "sectionTitleWords",
      "sectionText",
      "sectionCtaLabel",
      "sectionCtaUrl",
    ],
    open: true,
    title: "Words",
  },
  {
    keys: [
      "sectionImage",
      "sectionStudio",
      "sectionFill",
      "sectionShader",
      "sectionShaderOpacity",
    ],
    open: false,
    title: "Picture and background",
  },
  {
    keys: [
      "sectionInk",
      "sectionTitleFont",
      "sectionTitleFont2",
      "sectionBodyFont",
    ],
    open: false,
    title: "Type and color",
  },
  { keys: [], open: false, title: "Layout" },
  // Bare: the slot's own settings are titled "Card slot" already.
  { keys: ["sectionSlot"], open: true, title: "" },
];

const NAMED = new Set(GROUPS.flatMap((g) => g.keys));

export function StageCardGroups({
  after,
  field,
  keys,
}: {
  /** Drawn at the end of a group, by its title: the Words' button hint. */
  after?: Partial<Record<string, ReactNode>>;
  field: (key: string) => ReactNode;
  /** The card's settings shown here, in any order. */
  keys: string[];
}) {
  const shown = new Set(keys);
  return GROUPS.map((group) => {
    const own =
      group.title === "Layout"
        ? keys.filter((k) => !NAMED.has(k))
        : group.keys.filter((k) => shown.has(k));
    if (!own.length) {
      return null;
    }
    if (!group.title) {
      return own.map((k) => field(k));
    }
    return (
      <PageSection key={group.title} open={group.open} title={group.title}>
        {own.map((k) => field(k))}
        {after?.[group.title] ?? null}
      </PageSection>
    );
  });
}
