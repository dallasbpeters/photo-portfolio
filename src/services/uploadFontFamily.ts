import {
  fontRefId,
  isUploadedFontCss,
  parseFontRef,
} from "../../config/fontRef.js";
import {
  type FontCut,
  fontFaceCss,
  fontFileType,
  fontFormat,
  fontSlug,
  mergeFontSheets,
} from "../../config/fontUpload.js";
import { apiBase, authStorage } from "./portfolioService";
import { sessionProblem, uploadFailure } from "./uploadSession";

/** One file to upload, with the weight and style it was given. */
export interface FontFileDraft {
  file: File;
  style: "italic" | "normal";
  weight: number;
}

/**
 * Sends a family's files to the public blob store, then a stylesheet that
 * declares them, and returns the font ref to store on the kit's typeface
 * (config/fontRef.ts, `u:`).
 */
export const uploadFontFamily = async (
  family: string,
  drafts: FontFileDraft[],
  onProgress?: (done: number, total: number) => void
): Promise<string> => {
  const token = authStorage.getToken();
  const problem = sessionProblem(token);
  if (problem) {
    throw new Error(problem);
  }
  const { upload } = await import("@vercel/blob/client");
  const slug = fontSlug(family);
  const send = (path: string, body: Blob, contentType: string) =>
    upload(path, body, {
      access: "public",
      clientPayload: token ?? "",
      contentType,
      handleUploadUrl: `${apiBase()}/api/upload`,
    });

  try {
    const total = drafts.length + 1;
    let done = 0;
    const cuts: FontCut[] = await Promise.all(
      drafts.map(async (draft) => {
        const type = fontFileType(draft.file.name);
        if (!type) {
          throw new Error(`${draft.file.name} isn't a font file`);
        }
        const ext = draft.file.name.split(".").pop()?.toLowerCase() ?? "woff2";
        const cut = `${draft.weight}${draft.style === "italic" ? "i" : ""}`;
        const blob = await send(
          `brand-fonts/files/${slug}-${cut}.${ext}`,
          draft.file,
          type
        );
        done += 1;
        onProgress?.(done, total);
        return {
          format: fontFormat(draft.file.name),
          style: draft.style,
          url: blob.url,
          weight: draft.weight,
        };
      })
    );
    const css = await send(
      `brand-fonts/${slug}.css`,
      new Blob([fontFaceCss(family, cuts)], { type: "text/css" }),
      "text/css"
    );
    onProgress?.(total, total);
    if (!isUploadedFontCss(css.url)) {
      throw new Error("The font stylesheet landed somewhere unexpected");
    }
    return fontRefId({
      family,
      kitId: null,
      source: "upload",
      url: css.url,
    });
  } catch (err) {
    throw uploadFailure(err);
  }
};

/**
 * Several uploads of one family (a weight at a time) joined into one: a
 * new stylesheet declaring every cut they hold. Returns its font ref and
 * the weights it has. The font files stay where they are.
 */
export const mergeUploadedFamily = async (
  family: string,
  refs: string[]
): Promise<{ ref: string; weights: number[] }> => {
  const token = authStorage.getToken();
  const problem = sessionProblem(token);
  if (problem) {
    throw new Error(problem);
  }
  const urls = refs
    .map((ref) => parseFontRef(ref))
    .flatMap((ref) => (ref?.source === "upload" && ref.url ? [ref.url] : []));
  const sheets = await Promise.all(
    urls.map(async (url) => {
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Couldn't read ${family}'s stylesheet`);
      }
      return res.text();
    })
  );
  const { css, weights } = mergeFontSheets(sheets);
  const { upload } = await import("@vercel/blob/client");
  try {
    const sheet = await upload(
      `brand-fonts/${fontSlug(family)}.css`,
      new Blob([css], { type: "text/css" }),
      {
        access: "public",
        clientPayload: token ?? "",
        contentType: "text/css",
        handleUploadUrl: `${apiBase()}/api/upload`,
      }
    );
    if (!isUploadedFontCss(sheet.url)) {
      throw new Error("The font stylesheet landed somewhere unexpected");
    }
    return {
      ref: fontRefId({ family, kitId: null, source: "upload", url: sheet.url }),
      weights,
    };
  } catch (err) {
    throw uploadFailure(err);
  }
};
