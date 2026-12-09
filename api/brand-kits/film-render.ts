import {
  createSandbox,
  getRenderProgress,
  renderMediaOnVercel,
} from "@remotion/vercel";
import { list } from "@vercel/blob";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { docsSlugOf } from "../../config/docsSite.js";
import {
  FILM_LOGO_LABEL,
  FILM_LOGOS,
  kitFilmOf,
} from "../../config/kitFilms.js";
import { getBearerUser } from "../_lib/auth.js";
import { blobToken } from "../_lib/blobToken.js";
import { loadKits } from "../_lib/brandKitStore.js";
import { handleCors } from "../_lib/cors.js";
import { getSql } from "../_lib/db.js";
import { parseJsonBody } from "../_lib/parseBody.js";

/**
 * A kit's brand film, rendered again in the cloud with the kits' current
 * logos (config/kitFilms.ts).
 *
 *   POST { kitId }               starts a render; answers { sandboxId, cmdId }
 *   GET  ?sandboxId=…&cmdId=…    how far it is; at the end, the new file's url
 *
 * The render runs on Vercel Sandbox (@remotion/vercel): a machine with
 * Chrome, set up here (a minute or two), then left to render on its own and
 * upload the MP4 to blob storage. The kit editor asks how far it is, and
 * puts the new film in the kit when it is done.
 */

export const config = { maxDuration: 300 };

const UUID = /^[0-9a-f-]{36}$/i;
/** How long the machine may run once the render has started. */
const RENDER_MINUTES = 40;

type Kits = Awaited<ReturnType<typeof loadKits>>;

/** Every logo input the films take, as SVG text, from the kits by name. */
const logoInputs = async (kits: Kits) => {
  const inputs: Record<string, string> = {};
  for (const [input, slug] of Object.entries(FILM_LOGOS)) {
    const kit = kits.find((k) => docsSlugOf(k.name) === slug);
    const logo = kit?.resolvedDoc.logos.find((l) =>
      FILM_LOGO_LABEL.test(l.label.trim())
    );
    if (logo) {
      // biome-ignore lint/performance/noAwaitInLoops: two small files.
      const res = await fetch(logo.url);
      if (res.ok) {
        inputs[input] = await res.text();
      }
    }
  }
  return inputs;
};

async function start(req: VercelRequest, res: VercelResponse) {
  const body = parseJsonBody(req.body);
  const kitId = String(body.kitId ?? "");
  const sql = getSql();
  const kits = await loadKits(sql);
  const kit = UUID.test(kitId) ? kits.find((k) => k.id === kitId) : undefined;
  const recipe = kit ? kitFilmOf(kit.name) : null;
  if (!(kit && recipe)) {
    return res.status(404).json({ error: "This kit has no film to render." });
  }
  const token = blobToken();
  if (!token) {
    return res.status(500).json({ error: "Blob storage isn't set up." });
  }
  // The newest upload of the film's project (its `npm run ship-bundle`).
  const { blobs } = await list({
    prefix: `film-bundles/${recipe.bundle}-`,
    token,
  });
  const [bundle] = blobs.sort(
    (a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime()
  );
  if (!bundle) {
    return res.status(409).json({
      error: `The film's project isn't uploaded yet (film-bundles/${recipe.bundle}-…tgz).`,
    });
  }
  const inputProps = await logoInputs(kits);
  const sandbox = await createSandbox({ resources: { vcpus: 8 } });
  const unpack = await sandbox.runCommand({
    args: [
      "-c",
      `mkdir -p remotion-bundle && curl -sfL "${bundle.url}" | tar xz -C remotion-bundle`,
    ],
    cmd: "bash",
  });
  if (unpack.exitCode !== 0) {
    await sandbox.stop();
    return res
      .status(502)
      .json({ error: "The film's project couldn't be unpacked." });
  }
  const slug = docsSlugOf(kit.name);
  const { cmdId, sandboxId } = await renderMediaOnVercel({
    codec: "h264",
    compositionId: recipe.composition,
    detached: true,
    detachedSandboxTimeoutInMilliseconds: RENDER_MINUTES * 60_000,
    inputProps,
    sandbox,
    vercelBlob: {
      access: "public",
      blobPath: `brand-kits/films/${slug}-film-16x9-${Date.now()}.mp4`,
      blobToken: token,
    },
  });
  return res.status(202).json({ cmdId, label: recipe.label, sandboxId });
}

async function progress(req: VercelRequest, res: VercelResponse) {
  const sandboxId = String(req.query.sandboxId ?? "");
  const cmdId = String(req.query.cmdId ?? "");
  if (!(sandboxId && cmdId)) {
    return res.status(400).json({ error: "Which render?" });
  }
  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json(await getRenderProgress({ cmdId, sandboxId }));
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) {
    return;
  }
  if (!getBearerUser(req.headers.authorization)) {
    return res.status(401).json({ error: "Sign in first." });
  }
  try {
    if (req.method === "POST") {
      return await start(req, res);
    }
    if (req.method === "GET") {
      return await progress(req, res);
    }
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    console.error("[film-render]", e);
    return res.status(502).json({
      error: e instanceof Error ? e.message : "The render couldn't start.",
    });
  }
}
