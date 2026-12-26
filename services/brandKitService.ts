import type { BrandGuidelines } from "../config/brandGuidelines";
import type { BrandKitDoc } from "../config/brandKit";
import type { ConceptStyle } from "../config/conceptStyle";
import type {
  AdobeFamily,
  CatalogFont,
  FontshareFont,
} from "../config/fontRef";
import { apiBase, jsonHeaders, readPageError } from "./portfolioService";

/**
 * The brand kits, in their own module.
 *
 * Moved out of portfolioService.ts, which is nearly two thousand lines and under
 * a shrink-only rule in scripts/check-file-size.ts — CI was failing on it. A
 * whole feature's client is exactly the kind of thing that should stop living
 * there, and lightroomService.ts had already set the precedent. The shared
 * request helpers are imported rather than copied.
 */

/** What the brand-kit endpoints hand back. See api/_lib/brandKitStore.ts. */
export interface BrandKit {
  createdAt: string;
  /** What this kit itself states. */
  doc: BrandKitDoc;
  id: string;
  /** Parts of `resolvedDoc` that came from the parent, named. */
  inherited: string[];
  name: string;
  parentId: string | null;
  parentName: string | null;
  /** What the kit means with its parent folded in. */
  resolvedDoc: BrandKitDoc;
  updatedAt: string;
  version: number | null;
  versionCount: number;
  versionId: string | null;
}

/** A comment on a guide section or a shared deliverable. */
export interface BrandKitComment {
  /** A guide section id or the deliverable's stable key. */
  anchor: string;
  author: string;
  body: string;
  createdAt: string;
  id: string;
  kitId: string;
  kitName: string;
  /** The comment this answers; null for a top-level comment. */
  parentId: string | null;
  resolved: boolean;
  /** The guide section title, or "deliverable". */
  section: string;
}

export type BrandKitCommentAction =
  | {
      anchor: string;
      body: string;
      comment: "add";
      emailClients?: boolean;
      section: string;
    }
  | { body: string; comment: "reply"; id: string }
  | { comment: "resolve"; id: string; resolved: boolean }
  | { comment: "delete"; id: string };

export interface BrandKitVersion {
  createdAt: string;
  doc: BrandKitDoc;
  id: string;
  version: number;
}

/**
 * The brand kits.
 *
 * `save` sends the whole document rather than a patch of it, because a version
 * is the whole document — there is nothing meaningful to send half of. The
 * server writes a new version for every call that carries one, which is why the
 * panel debounces nothing and saves on a press.
 */
export const brandKitsApi = {
  /** The families in an Adobe Fonts web project. */
  adobeFamilies: async (kitId: string): Promise<AdobeFamily[]> => {
    const res = await fetch(
      `${apiBase()}/api/brand-kits?typekit=${encodeURIComponent(kitId)}`,
      { headers: jsonHeaders() }
    );
    if (!res.ok) {
      throw new Error(await readPageError(res, "Could not load that project"));
    }
    return (await res.json()) as AdobeFamily[];
  },
  /** `parentId` makes it a sub-brand. One level only — see patch 032. */
  /** Adds, answers, resolves or deletes a comment on the kit's guide. */
  comment: async (
    id: string,
    action: BrandKitCommentAction
  ): Promise<{ emailed?: boolean }> => {
    const res = await fetch(`${apiBase()}/api/brand-kits/${id}`, {
      body: JSON.stringify(action),
      headers: jsonHeaders(),
      method: "POST",
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Couldn't save the comment"));
    }
    return (await res.json()) as { emailed?: boolean };
  },

  /** Every kit's guide comments and replies, oldest first. */
  comments: async (): Promise<BrandKitComment[]> => {
    const res = await fetch(`${apiBase()}/api/brand-kits?comments=all`, {
      headers: jsonHeaders(),
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Couldn't load the comments"));
    }
    return ((await res.json()) as { comments: BrandKitComment[] }).comments;
  },

  create: async (
    name: string,
    doc?: BrandKitDoc,
    parentId?: string | null
  ): Promise<BrandKit> => {
    const res = await fetch(`${apiBase()}/api/brand-kits`, {
      body: JSON.stringify({ doc, name, parentId }),
      headers: jsonHeaders(),
      method: "POST",
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Could not create the kit"));
    }
    return (await res.json()) as BrandKit;
  },

  /** The kit as a DESIGN.md file's text. */
  /** A kit as DESIGN.md; `publicGuide` for a signed-out reader of a public guide. */
  designMd: async (id: string, publicGuide = false): Promise<string> => {
    const res = await fetch(
      `${apiBase()}/api/brand-kits?${publicGuide ? "publicDesign" : "design"}=${encodeURIComponent(id)}`,
      { headers: jsonHeaders() }
    );
    if (!res.ok) {
      throw new Error(await readPageError(res, "Couldn't make the DESIGN.md"));
    }
    return await res.text();
  },

  /** Every family in Fontshare's catalog. */
  fontshareFonts: async (): Promise<FontshareFont[]> => {
    const res = await fetch(`${apiBase()}/api/brand-kits?fonts=fontshare`, {
      headers: jsonHeaders(),
    });
    if (!res.ok) {
      throw new Error(
        await readPageError(res, "Could not load Fontshare fonts")
      );
    }
    return (await res.json()) as FontshareFont[];
  },

  /**
   * A picture for a frame, made from the kit: Claude writes the prompt from
   * the kit's voice, palette, notes and pictures, and fal makes it at the
   * frame's shape. Comes back already on our own storage.
   */
  generateImage: async (
    /** The brand to make it from, or null for the request alone. */
    kitId: string | null,
    req: {
      ask: string;
      height: number;
      look: string;
      matchPhotos: boolean;
      /** A model id from the models list, or "auto". */
      model: string;
      width: number;
    }
  ): Promise<{ prompt: string; url: string }> => {
    const res = await fetch(`${apiBase()}/api/brand-kits`, {
      body: JSON.stringify({ action: "image", kitId, ...req }),
      headers: jsonHeaders(),
      method: "POST",
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Couldn't make the picture"));
    }
    return (await res.json()) as { prompt: string; url: string };
  },

  get: async (id: string): Promise<BrandKit> => {
    const res = await fetch(`${apiBase()}/api/brand-kits/${id}`, {
      headers: jsonHeaders(),
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Could not load the kit"));
    }
    return (await res.json()) as BrandKit;
  },

  /** Every Google Fonts family, most popular first. */
  googleFonts: async (): Promise<CatalogFont[]> => {
    const res = await fetch(`${apiBase()}/api/brand-kits?fonts=google`, {
      headers: jsonHeaders(),
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Could not load Google Fonts"));
    }
    return (await res.json()) as CatalogFont[];
  },

  /** The kit with its history — asked for only when a kit is open. */
  history: async (
    id: string
  ): Promise<BrandKit & { versions: BrandKitVersion[] }> => {
    const res = await fetch(`${apiBase()}/api/brand-kits/${id}?versions=1`, {
      headers: jsonHeaders(),
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Could not load the history"));
    }
    return (await res.json()) as BrandKit & { versions: BrandKitVersion[] };
  },

  /**
   * A logo a site scan found, kept as our own file: inline SVG markup, or the
   * address of an image the site serves. Resolves to its new address.
   */
  /**
   * A logo updated in place: every copy of its old address, in every kit,
   * page, board, review and proposal, becomes the new one.
   */
  /** Makes the logos already placed follow the kit's chosen logo. */
  linkLogos: async (kitId: string): Promise<number> => {
    const res = await fetch(`${apiBase()}/api/brand-kits`, {
      body: JSON.stringify({ action: "linkLogos", kitId }),
      headers: jsonHeaders(),
      method: "POST",
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Couldn't link the logos"));
    }
    return ((await res.json()) as { linked: number }).linked;
  },

  list: async (): Promise<BrandKit[]> => {
    const res = await fetch(`${apiBase()}/api/brand-kits`, {
      headers: jsonHeaders(),
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Could not load brand kits"));
    }
    return (await res.json()) as BrandKit[];
  },

  /**
   * Moves a kit under another brand as its sub-brand, or out on its own with
   * null. One level only: the server refuses a sub-brand of a sub-brand.
   */
  move: async (id: string, parentId: string | null): Promise<BrandKit> => {
    const res = await fetch(`${apiBase()}/api/brand-kits/${id}`, {
      body: JSON.stringify({ parentId }),
      headers: jsonHeaders(),
      method: "PATCH",
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Could not move the kit"));
    }
    return (await res.json()) as BrandKit;
  },

  /**
   * A guide anyone can read, by slug or id, when the kit is switched to a
   * public guide. Throws when it isn't (or doesn't exist).
   */
  publicGuide: async (slugOrId: string): Promise<BrandKit> => {
    const res = await fetch(
      `${apiBase()}/api/brand-kits?guide=${encodeURIComponent(slugOrId)}`
    );
    if (!res.ok) {
      throw new Error(
        await readPageError(res, "This brand guide isn't public")
      );
    }
    return (await res.json()) as BrandKit;
  },

  remove: async (id: string): Promise<void> => {
    const res = await fetch(`${apiBase()}/api/brand-kits/${id}`, {
      headers: jsonHeaders(),
      method: "DELETE",
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Could not delete the kit"));
    }
  },

  rename: async (id: string, name: string): Promise<BrandKit> => {
    const res = await fetch(`${apiBase()}/api/brand-kits/${id}`, {
      body: JSON.stringify({ name }),
      headers: jsonHeaders(),
      method: "PATCH",
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Could not rename the kit"));
    }
    return (await res.json()) as BrandKit;
  },
  replaceLogo: async (
    from: string,
    to: string
  ): Promise<Record<string, number>> => {
    const res = await fetch(`${apiBase()}/api/brand-kits`, {
      body: JSON.stringify({ action: "replaceLogo", from, to }),
      headers: jsonHeaders(),
      method: "POST",
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Couldn't update the logo"));
    }
    return ((await res.json()) as { replaced: Record<string, number> })
      .replaced;
  },

  /**
   * A new version, or with `autosave` the editor's own save, which folds into
   * the kit's working version while it is one. Renaming is separate, and
   * deliberately not a version.
   */
  save: async (
    id: string,
    doc: BrandKitDoc,
    options: { autosave?: boolean; expectedVersionId?: string | null } = {}
  ): Promise<BrandKit> => {
    const res = await fetch(`${apiBase()}/api/brand-kits/${id}`, {
      body: JSON.stringify(
        options.autosave
          ? {
              autosave: true,
              doc,
              expectedVersionId: options.expectedVersionId,
            }
          : { doc }
      ),
      headers: jsonHeaders(),
      method: "PATCH",
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Could not save the kit"));
    }
    return (await res.json()) as BrandKit;
  },

  saveComponentStyle: async (
    id: string,
    componentStyle: ConceptStyle
  ): Promise<BrandKit> => {
    const res = await fetch(`${apiBase()}/api/brand-kits/${id}`, {
      body: JSON.stringify({ componentStyle }),
      headers: jsonHeaders(),
      method: "PATCH",
    });
    if (!res.ok) {
      throw new Error(
        await readPageError(res, "Could not save the component style")
      );
    }
    return (await res.json()) as BrandKit;
  },

  siteLogo: async (
    logo: { src: string } | { svg: string }
  ): Promise<string> => {
    const res = await fetch(`${apiBase()}/api/brand-kits`, {
      body: JSON.stringify({ action: "siteLogo", ...logo }),
      headers: jsonHeaders(),
      method: "POST",
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Couldn't keep the logo"));
    }
    return ((await res.json()) as { url: string }).url;
  },

  /**
   * A website's page with its scripts stripped, and the text of the
   * stylesheets it links to, for scanning (lib/scanSite).
   */
  sitePage: async (
    url: string
  ): Promise<{ css: string; html: string; url: string }> => {
    const res = await fetch(
      `${apiBase()}/api/brand-kits?page=${encodeURIComponent(url)}`,
      { headers: jsonHeaders() }
    );
    if (!res.ok) {
      throw new Error(await readPageError(res, "Couldn't load that site"));
    }
    const page = (await res.json()) as {
      css?: string;
      html: string;
      url: string;
    };
    return { css: page.css ?? "", html: page.html, url: page.url };
  },

  /** Ad copy in the kit's voice: three variants, or a translation. */
  writeCopy: async (
    kitId: string,
    req: {
      brief: string;
      current: { body: string; cta: string; headline: string };
      language: string;
      size: string;
    }
  ): Promise<
    {
      angle: string;
      body: string;
      cta: string;
      headline: string;
      kicker?: string;
    }[]
  > => {
    const res = await fetch(`${apiBase()}/api/brand-kits`, {
      body: JSON.stringify({ action: "copy", kitId, ...req }),
      headers: jsonHeaders(),
      method: "POST",
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Couldn't write copy"));
    }
    const json = (await res.json()) as {
      variants: {
        angle: string;
        body: string;
        cta: string;
        headline: string;
        kicker?: string;
      }[];
    };
    return json.variants;
  },

  /**
   * Words for every text box of a design in the kit's voice (the Brand
   * panel): three variants, or one translated; each is new words by box id.
   */
  writeFrameCopy: async (
    kitId: string,
    req: {
      boxes: {
        id: string;
        role: string;
        size: number;
        text: string;
        x: number;
        y: number;
      }[];
      brief: string;
      language: string;
      size: string;
    }
  ): Promise<{ angle: string; texts: Record<string, string> }[]> => {
    const res = await fetch(`${apiBase()}/api/brand-kits`, {
      body: JSON.stringify({ action: "frameCopy", kitId, ...req }),
      headers: jsonHeaders(),
      method: "POST",
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Couldn't write the words"));
    }
    return (
      (await res.json()) as {
        variants: { angle: string; texts: Record<string, string> }[];
      }
    ).variants;
  },

  /**
   * Has Claude write the brand's guidelines from the kit, and saves them as a
   * new version. Returns the written prose and the new version number.
   */
  writeGuidelines: async (
    id: string
  ): Promise<{ guidelines: BrandGuidelines; version: number | null }> => {
    const res = await fetch(`${apiBase()}/api/brand-kits`, {
      body: JSON.stringify({ action: "guidelines", kitId: id }),
      headers: jsonHeaders(),
      method: "POST",
    });
    if (!res.ok) {
      throw new Error(
        await readPageError(res, "Couldn't write the guidelines")
      );
    }
    return (await res.json()) as {
      guidelines: BrandGuidelines;
      version: number | null;
    };
  },

  /**
   * A page section's words, rewritten for its page and the kit's brand
   * (api/_lib/sectionWriter.ts): the same number, in the same order.
   */
  writeSection: async (
    kitId: string | null,
    req: {
      after: string[];
      before: string[];
      design: string;
      note: string;
      page: { description: string; title: string };
      words: { role: string; text: string }[];
    }
  ): Promise<string[]> => {
    const res = await fetch(`${apiBase()}/api/brand-kits`, {
      body: JSON.stringify({ action: "section", kitId, ...req }),
      headers: jsonHeaders(),
      method: "POST",
    });
    if (!res.ok) {
      throw new Error(await readPageError(res, "Couldn't write the section"));
    }
    return ((await res.json()) as { texts: string[] }).texts;
  },
};
