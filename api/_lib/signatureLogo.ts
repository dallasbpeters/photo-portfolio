import sharp from "sharp";
import {
  SIGNATURE_LOGO_PX,
  signatureLogoUrl,
} from "../../config/emailSignature.js";
import { kitForSlug } from "../../config/kitSlug.js";
import { loadKits } from "./brandKitStore.js";
import type { getSql } from "./db.js";

/**
 * A kit's email-signature logo as a PNG, at /brand/<kit id>/email-logo.png.
 *
 * Mail clients strip SVG and data: images, so the signature needs a hosted
 * raster. Drawn from the kit's logo each time it's asked for (and cached at the
 * edge), so a new logo in the kit reaches every signature already sent out.
 * Public on purpose: a recipient's mail client fetches it with no sign-in, and
 * it's the logo the brand puts on everything anyway. Nothing else of the kit
 * is served.
 */

type Sql = ReturnType<typeof getSql>;

const MAX_WIDTH = 320;

export const signatureLogoPng = async (
  sql: Sql,
  kitParam: string
): Promise<Buffer | null> => {
  const kit = kitForSlug(await loadKits(sql), kitParam);
  const url = kit ? signatureLogoUrl(kit.resolvedDoc) : null;
  if (!url) {
    return null;
  }
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Could not download the logo (${res.status})`);
  }
  const source = Buffer.from(await res.arrayBuffer());
  // sharp draws SVG at 72dpi unless told otherwise; 300 keeps the mark crisp.
  return sharp(source, { density: 300 })
    .resize({
      fit: "inside",
      height: SIGNATURE_LOGO_PX,
      width: MAX_WIDTH,
      withoutEnlargement: false,
    })
    .png()
    .toBuffer();
};
