import { useState } from "react";
import { toast } from "sonner";
import { AD_SIZES } from "../../../config/adLayout";
import type { SocialBrand } from "../../../config/socialPreview";
import { zip } from "../../lib/zip";
import { portfolioService } from "../../services/portfolioService";
import { socialPacksApi } from "../../services/socialPackService";
import type { BoardItem } from "../../types";
import { downloadNamed } from "../io/downloadImage";
import { packSizesFor, socialPackFiles } from "../io/socialPack";

/**
 * Making a social pack: draw the frame at every chosen size, then either
 * download the zip here or upload the files and make a link a client opens.
 */

export type PackStep =
  | { kind: "idle" }
  | { done: number; kind: "drawing" | "uploading"; total: number }
  | { kind: "shared"; token: string };

const NOT_FILE = /[^a-z0-9]+/g;

const fileStem = (title: string): string =>
  title.toLowerCase().replace(NOT_FILE, "-").slice(0, 60) || "social";

export const useSocialPack = ({
  boardId,
  brand,
  frame,
  items,
}: {
  boardId: string | undefined;
  brand: SocialBrand | null;
  frame: BoardItem;
  items: BoardItem[];
}) => {
  const [step, setStep] = useState<PackStep>({ kind: "idle" });
  const all = packSizesFor(frame, AD_SIZES);

  const draw = async (groups: Set<string>) => {
    const sizes = all.filter((s) => groups.has(s.group));
    const out = await socialPackFiles(items, frame.id, sizes, (done, total) =>
      setStep({ done, kind: "drawing", total })
    );
    if (out.failed.length > 0) {
      toast.error(`Couldn't draw: ${out.failed.join(", ")}`);
    }
    return out.files;
  };

  const download = async (groups: Set<string>, title: string) => {
    try {
      const files = await draw(groups);
      if (files.length > 0) {
        downloadNamed(zip(files), `${fileStem(title)}-social-pack.zip`);
        toast.success(`Downloaded ${files.length} sizes`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't draw the pack");
    } finally {
      setStep({ kind: "idle" });
    }
  };

  const share = async (groups: Set<string>, title: string, note: string) => {
    if (!boardId) {
      toast.error("Save the board first");
      return;
    }
    try {
      const files = await draw(groups);
      if (files.length === 0) {
        setStep({ kind: "idle" });
        return;
      }
      let done = 0;
      setStep({ done, kind: "uploading", total: files.length });
      // A few at a time: they go straight to the blob store, but forty-odd at
      // once is enough to stall a home connection.
      const uploaded: { name: string; sizeId: string; url: string }[] = [];
      const queue = [...files];
      const worker = async () => {
        for (let file = queue.shift(); file; file = queue.shift()) {
          const leaf = file.name.replace("/", "-");
          // biome-ignore lint/performance/noAwaitInLoops: a bounded pool of uploads
          const { url } = await portfolioService.uploadImageFile(
            new File([file.bytes], leaf, { type: "image/png" }),
            undefined,
            "boards/packs"
          );
          uploaded.push({ name: file.name, sizeId: file.sizeId, url });
          done += 1;
          setStep({ done, kind: "uploading", total: files.length });
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
      const order = files.map((f) => f.sizeId);
      uploaded.sort(
        (a, b) => order.indexOf(a.sizeId) - order.indexOf(b.sizeId)
      );
      const { token } = await socialPacksApi.create(boardId, {
        brand,
        files: uploaded,
        note,
        title,
      });
      setStep({ kind: "shared", token });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't make the link");
      setStep({ kind: "idle" });
    }
  };

  return {
    download,
    reset: () => setStep({ kind: "idle" }),
    share,
    sizes: all,
    step,
  };
};
