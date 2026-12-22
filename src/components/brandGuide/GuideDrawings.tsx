import { toast } from "sonner";
import type { BrandKitDoc } from "../../../config/brandKit.js";
import type { KitDrawing } from "../../../config/kitDrawings.js";
import { DRAWINGS } from "../../boards/studio/generators/brandDrawingShapes";
import { kitDrawingSvg } from "../../boards/studio/generators/kitDrawingSvg";
import { brandKitsApi } from "../../services/brandKitService";
import { copyText, HubBlock } from "./GuideHub";
import { GuideSectionHead } from "./GuideShell";
import "./GuideDrawings.css";

/**
 * The drawings saved to the kit from the Studio's Brand Drawings tool, each
 * drawn from its recipe, with what it stands for in the brand's own artwork
 * rules (the paragraph that starts with its name), and its SVG to copy or
 * download. The kit's owner can take one out.
 */

const PARAGRAPHS = /\n\s*\n/;

/** The kit's own words on a drawing: its paragraph in the artwork rules. */
const meaningOf = (doc: BrandKitDoc, drawing: KitDrawing) => {
  const label = DRAWINGS.find((d) => d.value === drawing.drawing)?.label;
  if (!label) {
    return null;
  }
  return (
    doc.guidelines.artwork
      .split(PARAGRAPHS)
      .map((p) => p.trim())
      .find((p) => p.startsWith(`${label}:`)) ?? null
  );
};

const NOT_WORD = /[^a-z0-9]+/g;
const EDGE_DASH = /^-|-$/g;

const fileNameOf = (name: string) => {
  const slug = name.toLowerCase().replace(NOT_WORD, "-").replace(EDGE_DASH, "");
  return `${slug || "drawing"}.svg`;
};

const download = (svg: string, name: string) => {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileNameOf(name);
  link.click();
  URL.revokeObjectURL(url);
};

function DrawingCard({
  doc,
  drawing,
  onRemove,
}: {
  doc: BrandKitDoc;
  drawing: KitDrawing;
  onRemove?: () => void;
}) {
  const svg = kitDrawingSvg(drawing);
  const meaning = meaningOf(doc, drawing);
  const kind =
    DRAWINGS.find((d) => d.value === drawing.drawing)?.label ?? "Drawing";
  return (
    <li className="guide-drawings__card">
      <img
        alt=""
        className="guide-drawings__picture"
        height={drawing.size.h}
        src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
        width={drawing.size.w}
      />
      <p className="guide-drawings__name">{drawing.name}</p>
      <p className="guide-drawings__meta">
        {kind} · {drawing.size.w}×{drawing.size.h}
      </p>
      {meaning ? <p className="guide-drawings__meaning">{meaning}</p> : null}
      <div className="guide-drawings__actions">
        <button
          className="guide-btn"
          onClick={() => copyText(svg, `${drawing.name} SVG`)}
          type="button"
        >
          Copy SVG
        </button>
        <button
          className="guide-btn"
          onClick={() => download(svg, drawing.name)}
          type="button"
        >
          Download SVG
        </button>
        {onRemove ? (
          <button className="guide-btn" onClick={onRemove} type="button">
            Remove
          </button>
        ) : null}
      </div>
    </li>
  );
}

export function DrawingsSection({
  doc,
  kitId,
  onSaved,
  owner,
}: {
  doc: BrandKitDoc;
  kitId: string;
  onSaved?: () => unknown;
  /** The kit's owner is reading: each drawing can be taken out. */
  owner: boolean;
}) {
  const drawings = doc.drawings ?? [];
  if (drawings.length === 0) {
    return null;
  }
  const remove = async (id: string) => {
    try {
      // The kit as the server has it: the save replaces the whole document.
      const fresh = await brandKitsApi.get(kitId);
      if (!(fresh.doc.drawings ?? []).some((d) => d.id === id)) {
        toast.error(
          "That drawing comes from the parent brand. Remove it there."
        );
        return;
      }
      await brandKitsApi.save(kitId, {
        ...fresh.doc,
        drawings: (fresh.doc.drawings ?? []).filter((d) => d.id !== id),
      });
      await onSaved?.();
      toast.success(
        "Drawing removed. The kit's History keeps the version before."
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't remove it.");
    }
  };
  return (
    <section className="guide-sec" id="drawings">
      <GuideSectionHead
        intro={`${drawings.length} ${drawings.length === 1 ? "drawing" : "drawings"}, made in the Studio's Brand Drawings tool. Copy or download each as SVG.`}
        title="Drawings"
      />
      <HubBlock label="Saved drawings" wide>
        <ul className="guide-drawings__grid">
          {drawings.map((drawing) => (
            <DrawingCard
              doc={doc}
              drawing={drawing}
              key={drawing.id}
              onRemove={
                owner && onSaved ? () => void remove(drawing.id) : undefined
              }
            />
          ))}
        </ul>
      </HubBlock>
    </section>
  );
}
