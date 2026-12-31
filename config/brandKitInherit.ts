/**
 * How a sub-brand's kit takes what it leaves empty from its parent's kit.
 *
 * Split out of brandKit.ts, which holds the document's shape and limits.
 * Dependency-free and free of browser and Node globals, like every module here.
 */

import { hasGuidelines } from "./brandGuidelines.ts";
import type { BrandKitDoc } from "./brandKit.ts";

/**
 * A sub-brand's document, resolved against its parent.
 *
 * Each part is inherited only when the child leaves it empty (a stated part
 * replaces the parent's wholesale, never merged — a palette from two brands is
 * one nobody chose), and an empty text field such as `voice` means "not
 * stated" rather than deliberately blank.
 */
const ownOrInherited = <T>(own: T[], inherited: T[]): T[] =>
  own.length > 0 ? own : inherited;

export const resolveKitDoc = (
  child: BrandKitDoc,
  parent: BrandKitDoc | null
): BrandKitDoc => {
  if (!parent) {
    return child;
  }
  return {
    adobeKitId: child.adobeKitId ?? parent.adobeKitId,
    canvasComponentOrder: child.canvasComponentOrder,
    componentStyles: ownOrInherited(
      child.componentStyles,
      parent.componentStyles
    ),
    componentsFrom: child.componentsFrom ?? parent.componentsFrom,
    deliverables: child.deliverables ?? [],
    drawings: ownOrInherited(child.drawings ?? [], parent.drawings ?? []),
    film: child.film ?? parent.film ?? null,
    guidelinePages: child.guidelinePages,
    guidelines: hasGuidelines(child.guidelines)
      ? child.guidelines
      : parent.guidelines,
    guideSlots: child.guideSlots,
    icons: child.icons ?? parent.icons ?? null,
    libraryCollectionId:
      child.libraryCollectionId ?? parent.libraryCollectionId,
    logos: ownOrInherited(child.logos, parent.logos),
    look: child.look ?? parent.look,
    motion: ownOrInherited(child.motion, parent.motion),
    nodeStyle: child.nodeStyle ?? parent.nodeStyle ?? null,
    offBrand: ownOrInherited(child.offBrand, parent.offBrand),
    onBrand: ownOrInherited(child.onBrand, parent.onBrand),
    palette: ownOrInherited(child.palette, parent.palette),
    paletteFrom: child.paletteFrom ?? parent.paletteFrom,
    publicGuide: child.publicGuide === true,
    references: ownOrInherited(child.references, parent.references),
    scans: child.websites.length > 0 ? child.scans : parent.scans,
    screens: ownOrInherited(child.screens ?? [], parent.screens ?? []),
    shaders: ownOrInherited(child.shaders, parent.shaders),
    shadows: child.shadows ?? parent.shadows,
    socialPosts: child.socialPosts,
    sounds: ownOrInherited(child.sounds ?? [], parent.sounds ?? []),
    typefaces: ownOrInherited(child.typefaces, parent.typefaces),
    typeScale: child.typeScale ?? parent.typeScale,
    voice: child.voice.trim() ? child.voice : parent.voice,
    websites: ownOrInherited(child.websites, parent.websites),
  };
};

/** Which parts of a resolved document came from the parent rather than the
 *  child — so the panel can say so instead of appearing to have values the
 *  sub-brand does not actually hold. */
export const inheritedParts = (
  child: BrandKitDoc,
  parent: BrandKitDoc | null
): string[] => {
  if (!parent) {
    return [];
  }
  // Each part: whether the child leaves it to the parent, which has it.
  const lists = [
    ["palette", "palette"],
    ["typefaces", "typefaces"],
    ["logos", "logos"],
    ["shaders", "shaders"],
    ["motion", "motion"],
    ["references", "references"],
    ["componentStyles", "components"],
  ] as const;
  const fromParent: [string, boolean][] = [
    ...lists.map(([key, label]): [string, boolean] => [
      label,
      child[key].length === 0 && parent[key].length > 0,
    ]),
    ["type scale", !child.typeScale && Boolean(parent.typeScale)],
    ["shadows", !child.shadows && Boolean(parent.shadows)],
    ["look", !child.look && Boolean(parent.look)],
    ["film", !child.film && Boolean(parent.film)],
    ["icons", !child.icons && Boolean(parent.icons)],
    ["sounds", !child.sounds?.length && Boolean(parent.sounds?.length)],
    ["drawings", !child.drawings?.length && Boolean(parent.drawings?.length)],
    ["screens", !child.screens?.length && Boolean(parent.screens?.length)],
    ["voice", !child.voice.trim() && Boolean(parent.voice.trim())],
    [
      "library",
      !child.libraryCollectionId && Boolean(parent.libraryCollectionId),
    ],
  ];
  return fromParent
    .filter(([, inherited]) => inherited)
    .map(([label]) => label);
};
