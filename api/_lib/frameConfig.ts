import { cleanFrameFill } from "../../config/frameFill.js";
import { cleanPageDesign } from "../../config/pageDesign.js";
import { isSocialPreviewId } from "../../config/socialPreview.js";
import { parseStudioRecipe } from "./layerConfig.js";
import { text } from "./values.js";

/**
 * A frame's config as the save keeps it: whether it is designed, its
 * platform preview, its guides, and its flattened picture. Out of
 * boardItemConfig.ts, which was over the file-size limit.
 */

/** More guides than this on one frame is a mistake, not a layout. */
const MAX_GUIDES = 40;

const guideFractions = (raw: unknown): number[] =>
  Array.isArray(raw)
    ? raw
        .filter(
          (n): n is number =>
            typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1
        )
        .slice(0, MAX_GUIDES)
    : [];

/** A frame's design state, platform preview, and bounded guides. */
export const parseFrameConfig = (
  raw: unknown
): Record<string, unknown> | null => {
  const source = (raw ?? {}) as {
    cardSide?: unknown;
    designed?: unknown;
    fill?: unknown;
    pageDesign?: unknown;
    guides?: unknown;
    ownerOnly?: unknown;
    renderKey?: unknown;
    renderUrl?: unknown;
    socialPreview?: unknown;
    studio?: unknown;
  };
  const config: Record<string, unknown> = {};
  const pageDesign = cleanPageDesign(source.pageDesign);
  if (pageDesign) {
    config.pageDesign = pageDesign;
    config.designed = true;
  }
  if (source.designed === true) {
    config.designed = true;
  }
  // A business card's side, marked on the canvas (FrameCardSide.tsx).
  if (source.cardSide === "front" || source.cardSide === "back") {
    config.cardSide = source.cardSide;
  }
  // A draft from Covers, kept from a client's link (_lib/ownerFrames.ts).
  if (source.ownerOnly === true) {
    config.ownerOnly = true;
  }
  // Its own background colour (config/frameFill.ts).
  const fill = cleanFrameFill(source.fill);
  if (fill) {
    config.fill = fill;
  }
  // The flattened picture of a designed frame and the fingerprint it was
  // drawn at (boards/io/frameRender.ts): what a run hands a wired model.
  // Dropped here once, so every save lost it and a run got the frame's loose
  // layers instead — or nothing, and "not a public http(s) URL".
  const renderUrl = text(source.renderUrl, 2000);
  const renderKey = text(source.renderKey, 128);
  if (renderUrl?.startsWith("https://") && renderKey) {
    config.renderUrl = renderUrl;
    config.renderKey = renderKey;
  }
  // How a Studio layout made the frame, so "Edit in Studio" reopens it.
  const studio = parseStudioRecipe(source.studio);
  if (studio) {
    config.studio = studio;
  }
  if (isSocialPreviewId(source.socialPreview)) {
    config.socialPreview = source.socialPreview;
  }
  const guides = (source.guides ?? null) as {
    hideSafe?: unknown;
    x?: unknown;
    y?: unknown;
  } | null;
  if (guides && typeof guides === "object") {
    const x = guideFractions(guides.x);
    const y = guideFractions(guides.y);
    const hideSafe = guides.hideSafe === true;
    if (x.length > 0 || y.length > 0 || hideSafe) {
      config.guides = { hideSafe, x, y };
    }
  }
  return Object.keys(config).length > 0 ? config : null;
};
