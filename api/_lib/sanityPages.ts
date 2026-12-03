import type { VercelRequest, VercelResponse } from "@vercel/node";
import {
  SITE_PAGE_TYPE,
  type SitePageDoc,
  sitePageId,
} from "../../config/sanityPage.js";
import type { SanityMutation } from "../../config/sanityPatch.js";
import { parseJsonBody } from "./parseBody.js";
import { sanityConfig } from "./sanityCms.js";

/**
 * A board's site pages in Sanity (config/sanityPage.ts), for the builder's
 * two-way sync. Admin only.
 *
 *   GET  /api/boards/<id>?part=sanity&frame=<frameId>
 *        { configured, source, doc }  the page's published document, or null
 *   POST /api/boards/<id>?part=sanity  { frameId, mutations }
 *        applies the builder's changes; a pending draft gets them too, so
 *        publishing it in the Studio doesn't undo them
 *
 * Writing needs SANITY_API_WRITE_TOKEN (an Editor token) beside the settings
 * in sanityCms.ts. Without it the sync reports itself off.
 */

type Fetch = typeof fetch;

const API_VERSION = "2025-02-19";
const TIMEOUT_MS = 10_000;
const MAX_MUTATIONS = 500;
const FRAME_ID = /^[\w-]{1,80}$/;
const PATCH_OPS = new Set(["id", "insert", "set", "setIfMissing", "unset"]);

export const writeConfig = (env: NodeJS.ProcessEnv = process.env) => {
  const config = sanityConfig(env);
  const token = env.SANITY_API_WRITE_TOKEN?.trim() ?? "";
  return config && token ? { ...config, token } : null;
};

export type WriteConfig = NonNullable<ReturnType<typeof writeConfig>>;

const apiUrl = (config: WriteConfig, path: string) =>
  `https://${config.projectId}.api.sanity.io/v${API_VERSION}/data/${path}/${config.dataset}`;

export const sanityQuery = async (
  config: WriteConfig,
  groq: string,
  params: Record<string, string>,
  perspective: "drafts" | "published" | "raw",
  doFetch: Fetch
): Promise<unknown> => {
  const search = new URLSearchParams({ perspective, query: groq });
  for (const [key, value] of Object.entries(params)) {
    search.set(`$${key}`, JSON.stringify(value));
  }
  const res = await doFetch(`${apiUrl(config, "query")}?${search}`, {
    headers: { Authorization: `Bearer ${config.token}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    throw new Error(`Sanity answered ${res.status}`);
  }
  return ((await res.json()) as { result?: unknown }).result ?? null;
};

/**
 * The builder's mutations, if every one is a change to this page's own
 * document of a kind the sync makes; null otherwise.
 */
export const checkedMutations = (
  raw: unknown,
  id: string,
  boardId: string
): SanityMutation[] | null => {
  if (!Array.isArray(raw) || raw.length > MAX_MUTATIONS) {
    return null;
  }
  const out: SanityMutation[] = [];
  for (const mutation of raw) {
    const { createIfNotExists: create, patch } = (mutation ?? {}) as {
      createIfNotExists?: Partial<SitePageDoc>;
      patch?: Record<string, unknown>;
    };
    if (
      create &&
      create._id === id &&
      create._type === SITE_PAGE_TYPE &&
      create.boardId === boardId
    ) {
      out.push({ createIfNotExists: create });
    } else if (
      patch &&
      patch.id === id &&
      Object.keys(patch).every((key) => PATCH_OPS.has(key))
    ) {
      out.push({ patch });
    } else {
      return null;
    }
  }
  return out;
};

/** The patches again for the draft, when one is waiting to be published. */
const withDraft = (
  mutations: SanityMutation[],
  draftId: string
): SanityMutation[] => [
  ...mutations,
  ...mutations.flatMap((m) => {
    const { patch } = m as { patch?: Record<string, unknown> };
    return patch ? [{ patch: { ...patch, id: draftId } }] : [];
  }),
];

export const handleSanityPages = async (
  boardId: string,
  req: VercelRequest,
  res: VercelResponse,
  doFetch: Fetch = fetch,
  config: WriteConfig | null = writeConfig()
) => {
  if (!config) {
    return res.status(200).json({ configured: false });
  }
  const source = { dataset: config.dataset, projectId: config.projectId };
  try {
    if (req.method === "GET") {
      const frame = String(req.query.frame ?? "");
      if (!FRAME_ID.test(frame)) {
        return res.status(400).json({ error: "A frame id is required" });
      }
      const doc = await sanityQuery(
        config,
        "*[_id == $id][0]",
        { id: sitePageId(boardId, frame) },
        "published",
        doFetch
      );
      return res.status(200).json({ configured: true, doc, source });
    }
    if (req.method !== "POST") {
      res.setHeader("Allow", "GET, POST");
      return res.status(405).json({ error: "Method not allowed" });
    }
    const body = parseJsonBody(req.body);
    const frame = String(body.frameId ?? "");
    const id = sitePageId(boardId, frame);
    const mutations = FRAME_ID.test(frame)
      ? checkedMutations(body.mutations, id, boardId)
      : null;
    if (!mutations) {
      return res.status(400).json({ error: "Those changes can't be sent" });
    }
    if (mutations.length === 0) {
      return res.status(204).end();
    }
    const draftId = `drafts.${id}`;
    const hasDraft = Boolean(
      await sanityQuery(
        config,
        "count(*[_id == $id])",
        { id: draftId },
        "raw",
        doFetch
      )
    );
    const sent = await doFetch(apiUrl(config, "mutate"), {
      body: JSON.stringify({
        mutations: hasDraft ? withDraft(mutations, draftId) : mutations,
      }),
      headers: {
        Authorization: `Bearer ${config.token}`,
        "Content-Type": "application/json",
      },
      method: "POST",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!sent.ok) {
      console.error("[sanity] mutate failed", sent.status, await sent.text());
      return res.status(502).json({ error: "Sanity refused the changes" });
    }
    return res.status(204).end();
  } catch (error) {
    console.error("[sanity] page sync failed", error);
    return res.status(502).json({ error: "Couldn't reach Sanity" });
  }
};
