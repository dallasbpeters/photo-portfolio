import type { BrandKitDoc } from "../../config/brandKit.js";
import { facesOf, familyOf } from "../../config/designMd.js";
import {
  type SiteComponents,
  siteComponentsOf,
} from "../../config/siteComponents.js";
import type { SiteFace, SiteTypography } from "../../config/siteType.js";
import { loadKit } from "./brandKitStore.js";
import { getSql } from "./db.js";

/**
 * The site's typography, read from the brand kit its theme names
 * (config/siteType.ts). Server-side only: the kit is private, and the public
 * settings carry just its faces and type scale.
 */

const faceOf = (
  entry: BrandKitDoc["typefaces"][number] | undefined
): SiteFace | null =>
  entry ? { family: familyOf(entry), ref: entry.ref } : null;

/** What a kit gives a site; null when it has neither faces nor a scale. */
export const typographyOf = (kit: {
  id: string;
  name: string;
  resolvedDoc: BrandKitDoc;
}): SiteTypography | null => {
  const doc = kit.resolvedDoc;
  const faces = facesOf(doc.typefaces);
  const styles = doc.typeScale?.styles ?? [];
  if (doc.typefaces.length === 0 && styles.length === 0) {
    return null;
  }
  return {
    body: faceOf(faces.body),
    headline: faceOf(faces.headline),
    kitId: kit.id,
    kitName: kit.name,
    styles,
  };
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** What the site's kit gives it: its type and its components. */
export interface SiteKit {
  components: SiteComponents | null;
  typography: SiteTypography | null;
}

const NO_KIT: SiteKit = { components: null, typography: null };

/** Nothing when no kit is named, it is gone, or it cannot be read just now. */
export const loadSiteKit = async (
  brandKitId: string | null | undefined
): Promise<SiteKit> => {
  if (!(brandKitId && UUID.test(brandKitId))) {
    return NO_KIT;
  }
  try {
    const kit = await loadKit(getSql(), brandKitId);
    if (!kit) {
      return NO_KIT;
    }
    return {
      components: siteComponentsOf(kit),
      typography: typographyOf(kit),
    };
  } catch (e) {
    // The theme's own fonts and the pages' own buttons beat no site.
    console.error("[site kit]", e);
    return NO_KIT;
  }
};
