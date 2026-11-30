import type { Layout } from "./layoutTool";

/** The looks a layout tool offers, and the brief its copy writer gets. */

/** Starting points: each layout, then each again in other dress. */
export const looksOf = (layouts: Layout[]) => {
  const plain = layouts.map((l) => ({
    name: l.label,
    values: { layout: l.id },
  }));
  const dress = [
    { decor: "dots", label: "dark, dot grid", theme: "dark" },
    { decor: "blob", label: "brand color", theme: "brand" },
    { decor: "frame", label: "framed", theme: "light" },
    { decor: "stripes", label: "dark, stripes", theme: "dark" },
    { decor: "grid", label: "line grid", theme: "light" },
    { decor: "arc", label: "brand color, arc", theme: "brand" },
  ];
  const dressed = layouts.map((l, i) => {
    const d = dress[i % dress.length] ?? {
      decor: "none",
      label: "",
      theme: "light",
    };
    return {
      name: `${l.label}, ${d.label}`,
      values: { decor: d.decor, layout: l.id, theme: d.theme },
    };
  });
  return [...plain, ...dressed];
};

/** Runs of white space, folded to one in a brief. */
const SPACES = /\s+/g;

/** The copy writer's brief for a layout: what it is and each line's job. */
export const briefOf = (layout: Layout | undefined): string => {
  if (!layout) {
    return "";
  }
  const shape = (["kicker", "headline", "body"] as const)
    .map((f) => {
      const sample = String(layout.words[f] ?? "").trim();
      return sample
        ? `- ${f}: like "${sample.replace(SPACES, " ").slice(0, 90)}" (that job and length, in the brand's own words)`
        : `- ${f}: none, leave ""`;
    })
    .join("\n");
  return `A "${layout.label}" layout. Its lines, each shown with another business's sample for its job only:\n${shape}`;
};
