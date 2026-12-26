import {
  Download04Icon,
  Pdf01Icon,
  Png01Icon,
} from "@hugeicons-pro/core-stroke-sharp";
import { useState } from "react";
import { toast } from "sonner";
import { saveBlob } from "../../boards/studio/render";
import { imageOf } from "../../boards/tools/itemContext";
import type { Live } from "../brandGuide/GuideDeliverables";
import { downloadHref } from "./downloadHref";
import { TileAction } from "./TileActions";

const NOT_FILE = /[^\w.-]+/g;

/**
 * A deliverable's files for a client to keep. A frame is drawn fresh from
 * its board: a PDF at its real size (a print file at its paper size), or a
 * sharp PNG. A picture is its own file. Icon buttons, for a tile's row
 * (TileActions).
 */
export function DeliverableDownload({ one }: { one: Live }) {
  const [busy, setBusy] = useState<"pdf" | "png" | null>(null);
  const name = one.label.replace(NOT_FILE, "-");

  if (one.item.kind !== "frame") {
    const src = imageOf(one.item);
    return src ? (
      <TileAction
        download={downloadHref(src)}
        icon={Download04Icon}
        label={`Download ${one.label}`}
      />
    ) : null;
  }

  const make = async (kind: "pdf" | "png") => {
    setBusy(kind);
    try {
      const frames = [{ frame: one.item, items: one.items }];
      const file =
        kind === "pdf"
          ? await (await import("../brandGuide/guidePages")).guidePdf(frames)
          : await (await import("../../boards/io/frameRender")).renderFrameAt(
              one.item,
              one.items
            );
      saveBlob(file, `${name}.${kind}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not make the file");
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <TileAction
        busy={busy === "pdf"}
        disabled={busy !== null}
        icon={Pdf01Icon}
        label="Download a PDF"
        onClick={() => void make("pdf")}
      />
      <TileAction
        busy={busy === "png"}
        disabled={busy !== null}
        icon={Png01Icon}
        label="Download a PNG"
        onClick={() => void make("png")}
      />
    </>
  );
}
