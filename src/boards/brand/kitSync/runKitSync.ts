import { type LogoEntry, MAX_LOGOS } from "../../../../config/brandKit.js";
import { uploadTypeOf } from "../../../../config/uploads.js";
import { type BrandKit, brandKitsApi } from "../../../services/brandKitService";
import { portfolioService } from "../../../services/portfolioService";
import { LOGO_RULES, safeName } from "./plan";
import { fromBase64, runPart } from "./runPart";

/**
 * One kit's logos brought into step with its Logos folder on the Mac,
 * through the desktop app (electron/kitSync.mjs) and the kit's own API. The
 * work is runPart's; this is what is particular to logos: the original
 * folder calls (every desktop build has them), pictures uploaded to the
 * logos store, and a logo edited on the Mac replaced everywhere it is used.
 * Returns what changed, in words, for a toast.
 */

/** The kit's folder name: its name, as the Mac allows it. */
export const folderOf = (kit: Pick<BrandKit, "name">) => safeName(kit.name);

export const runKitSync = (
  sync: KitSyncBridge,
  kit: BrandKit
): Promise<string[]> => {
  const folder = folderOf(kit);
  return runPart<LogoEntry>(
    {
      list: () => sync.list(folder),
      read: (name) => sync.read(folder, name),
      saveManifest: (record) => sync.saveManifest(folder, record),
      write: (name, base64) => sync.write(folder, name, base64),
    },
    {
      addedLine: (label) => `Added ${label} to ${kit.name}`,
      entries: kit.doc.logos,
      entriesOf: (doc) => doc.logos,
      fullLine: (name) =>
        `${kit.name} already has ${MAX_LOGOS} logos, so ${name} wasn't added`,
      id: kit.id,
      max: MAX_LOGOS,
      newEntry: (label, url) => ({
        clearSpace: 0.5,
        label,
        minWidth: 96,
        rules: "",
        url,
      }),
      replaceEverywhere: async (replaced) => {
        for (const [from, to] of replaced) {
          // biome-ignore lint/performance/noAwaitInLoops: one logo at a time.
          await brandKitsApi.replaceLogo(from, to);
        }
      },
      rules: LOGO_RULES,
      upload: async (name, base64) => {
        // Typed from its name: a big raster is shrunk only when typed.
        const file = new File([fromBase64(base64)], name, {
          type: uploadTypeOf({ name, type: "" }),
        });
        return (
          await portfolioService.uploadImageFile(
            file,
            undefined,
            "brand-kits/logos"
          )
        ).url;
      },
      withEntries: (doc, logos) => ({ ...doc, logos }),
    }
  );
};
