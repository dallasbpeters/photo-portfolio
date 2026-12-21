import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { saveBlob } from "../../boards/studio/render";
import { imageOf } from "../../boards/tools/itemContext";
import type { Live } from "../brandGuide/GuideDeliverables";
import { downloadHref } from "./downloadHref";

const NOT_FILE = /[^\w.-]+/g;

/**
 * A deliverable's files for a client to keep. A frame is drawn fresh from
 * its board: a PDF at its real size (a print file at its paper size), or a
 * sharp PNG. A picture is its own file.
 */
export function DeliverableDownload({ one }: { one: Live }) {
  const [busy, setBusy] = useState<"pdf" | "png" | null>(null);
  const name = one.label.replace(NOT_FILE, "-");

  if (one.item.kind !== "frame") {
    const src = imageOf(one.item);
    return src ? (
      <div className="client-made__files">
        <a className="client-area__file" download href={downloadHref(src)}>
          <span>Download</span>
          <Download aria-hidden size={14} />
        </a>
      </div>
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
    <div className="client-made__files">
      {(["pdf", "png"] as const).map((kind) => (
        <button
          className="client-area__file client-made__file"
          disabled={busy !== null}
          key={kind}
          onClick={() => void make(kind)}
          type="button"
        >
          <span>{busy === kind ? "Making…" : kind.toUpperCase()}</span>
          <Download aria-hidden size={14} />
        </button>
      ))}
    </div>
  );
}
