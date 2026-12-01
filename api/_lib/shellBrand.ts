import { signatureLogoPath } from "../../config/emailSignature.js";
import type { getSql } from "./db.js";
import { publicGuideKit } from "./publicGuide.js";

/**
 * Share cards for the client pages: a brand guide and its social posts, and
 * the publishing (connect accounts) link. Without these, every such link
 * unfurled as the site's own card ("Design services in Austin…"), which says
 * nothing about what the client was sent.
 *
 * A guide that isn't public gets a card that doesn't name the brand: the
 * kit's name is client work, and a crawler is nobody in particular.
 */

type Sql = ReturnType<typeof getSql>;

const GUIDE_PATH =
  /^\/(?:brand\/([^/]+)(\/social)?|admin\/brand-kits\/([^/]+)\/(guide|social))\/?$/;
const CONNECT_PATH = /^\/connect\/[^/]+\/?$/;

export interface ShellCard {
  description: string;
  image?: string;
  title: string;
}

export const brandShellCard = async (
  sql: Sql,
  path: string,
  origin: string,
  siteName: string
): Promise<ShellCard | null> => {
  if (CONNECT_PATH.test(path)) {
    return {
      description:
        "Connect your social accounts so approved posts can be published. Not needed to review anything.",
      title: `Connect social accounts — ${siteName}`,
    };
  }
  const match = GUIDE_PATH.exec(path);
  if (!match) {
    return null;
  }
  const param = decodeURIComponent(match[1] ?? match[3] ?? "");
  const social = Boolean(match[2]) || match[4] === "social";
  const kit = param ? await publicGuideKit(sql, param) : null;
  if (!kit) {
    return {
      description: social
        ? "A brand's social posts."
        : "A brand's guidelines: logo, color, type and voice.",
      title: `${social ? "Social posts" : "Brand guide"} — ${siteName}`,
    };
  }
  return {
    description: social
      ? `${kit.name}'s social posts, as each platform shows them.`
      : `${kit.name}'s brand guidelines: logo, color, type, imagery and voice.`,
    image: kit.resolvedDoc.logos.length
      ? `${origin}${signatureLogoPath(kit.id)}`
      : undefined,
    title: `${kit.name} ${social ? "social posts" : "brand guide"} — ${siteName}`,
  };
};
