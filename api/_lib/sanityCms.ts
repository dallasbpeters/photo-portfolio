import {
  type SanityDoc,
  type SanitySource,
  sanityToCms,
} from "../../config/sanityCms.js";
import type { CmsDto } from "./siteCms.js";

/**
 * The site's Sanity content, read for its CMS (config/sanityCms.ts). Set per
 * Vercel project, like the database, so each site has its own:
 *
 *   SANITY_PROJECT_ID       turns it on; unset, the CMS is the built-in one only
 *   SANITY_DATASET          default "production"
 *   SANITY_API_READ_TOKEN   only for a private dataset
 *   SANITY_TYPES            comma list of document types; default every type
 *   SANITY_STUDIO_URL       where "Edit in Sanity" links go
 *
 * Only published documents are read. A Sanity outage leaves the built-in CMS
 * working: the error is logged and the Sanity collections are left out.
 */

type Fetch = typeof fetch;

const API_VERSION = "2025-02-19";
const MAX_DOCS = 2000;
const TIMEOUT_MS = 8000;
/** Sanity project ids and dataset names: lowercase letters, digits, - and _. */
const ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
/** Document type names start with a letter. */
const NAME = /^[a-zA-Z][\w.-]{0,63}$/;

interface Config extends SanitySource {
  token: string;
  types: string[];
}

export const sanityConfig = (
  env: Readonly<Record<string, string | undefined>> = process.env
): Config | null => {
  const projectId = env.SANITY_PROJECT_ID?.trim() ?? "";
  if (!ID.test(projectId)) {
    return null;
  }
  const dataset = env.SANITY_DATASET?.trim() || "production";
  return {
    dataset: ID.test(dataset) ? dataset : "production",
    projectId,
    studioUrl: env.SANITY_STUDIO_URL?.trim() || undefined,
    token: env.SANITY_API_READ_TOKEN?.trim() ?? "",
    types: (env.SANITY_TYPES ?? "")
      .split(",")
      .map((t) => t.trim())
      .filter((t) => NAME.test(t)),
  };
};

/** Every published document, of the chosen types or of every user type. */
export const sanityQueryUrl = (config: Config): string => {
  const only = config.types.length ? " && _type in $types" : "";
  const query = `*[!(_id in path("drafts.**")) && !(_type match "sanity.*") && !(_type match "system.*") && _type != "sitePage"${only}] | order(_createdAt asc) [0...${MAX_DOCS}]`;
  const params = new URLSearchParams({ perspective: "published", query });
  if (config.types.length) {
    params.set("$types", JSON.stringify(config.types));
  }
  // The CDN serves public reads; a token must go to the live API.
  const host = config.token ? "api" : "apicdn";
  return `https://${config.projectId}.${host}.sanity.io/v${API_VERSION}/data/query/${config.dataset}?${params}`;
};

export const loadSanityCms = async (
  doFetch: Fetch = fetch,
  config: Config | null = sanityConfig()
): Promise<CmsDto | null> => {
  if (!config) {
    return null;
  }
  try {
    const res = await doFetch(sanityQueryUrl(config), {
      headers: config.token ? { Authorization: `Bearer ${config.token}` } : {},
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      throw new Error(`Sanity answered ${res.status}`);
    }
    const body = (await res.json()) as { result?: unknown };
    const docs = Array.isArray(body.result) ? (body.result as SanityDoc[]) : [];
    return sanityToCms(config, docs);
  } catch (error) {
    console.error("[sanity] could not read content", error);
    return null;
  }
};
