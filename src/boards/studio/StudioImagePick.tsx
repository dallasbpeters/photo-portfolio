import { useState } from "react";
import { toast } from "sonner";
import { portfolioService } from "../../services/portfolioService";
import { useActiveBrand } from "../brand/ActiveBrand";
import { ImageToolView, type StudioTarget } from "./ImageToolView";
import { lastValues, rememberValues } from "./presets";
import { DEFAULT_PALETTE, defaultsOf, IMAGE_TOOLS } from "./tools";
import type { StudioRecipe, StudioValues } from "./types";
import "./StudioImagePick.css";

/** Keeps a made picture, and gives back the address it can be used from. */
const storeUpload = async (file: File): Promise<string> =>
  (await portfolioService.uploadImageFile(file, undefined, "boards/uploads"))
    .url;

const USE_IMAGE: StudioTarget = { label: "Use this image", where: "image" };

/**
 * The Studio's picture tools inside the image picker: Background Studio
 * first, then the mesh, liquid, pattern, gradient and the rest, each with
 * every control it has in the Studio. The picture made is stored and becomes
 * the image chosen, with how it was made so it can be opened again.
 */

const TOOLS = IMAGE_TOOLS.filter(
  (tool) => (tool.group ?? "Images") === "Images"
);

/** The picture tools offered here, for a list to choose among them. */
export const PICTURE_TOOLS = TOOLS.map(({ id, name }) => ({ id, name }));

const startOf = (id: string): StudioValues | undefined => {
  const tool = TOOLS.find((t) => t.id === id);
  const last = lastValues(id);
  return tool && last ? { ...defaultsOf(tool.params), ...last } : undefined;
};

/** The tool a reopened picture was made with, or the first. */
const firstTool = (tools: typeof TOOLS, start?: string) =>
  tools.some((t) => t.id === start) ? (start ?? "") : (tools[0]?.id ?? "");

export function StudioImagePick({
  only,
  onPick,
  start,
  store = storeUpload,
  target = USE_IMAGE,
}: {
  /** The tools offered, by id; all of them when absent. */
  only?: readonly string[] | null;
  onPick: (url: string, recipe: StudioRecipe) => Promise<void> | void;
  /** A picture made here before, reopened with its tool and settings. */
  start?: Pick<StudioRecipe, "tool" | "values"> | null;
  /** Where a made picture is kept, when not the board's uploads. */
  store?: (file: File) => Promise<string>;
  target?: StudioTarget;
}) {
  const brand = useActiveBrand();
  const entries = brand?.kit?.resolvedDoc.palette ?? [];
  const palette =
    entries.length > 0 ? entries.map((p) => p.value) : DEFAULT_PALETTE;
  const tools = only ? TOOLS.filter((t) => only.includes(t.id)) : TOOLS;
  const [toolId, setToolId] = useState(() => firstTool(tools, start?.tool));
  const [byTool, setByTool] = useState<Record<string, StudioValues>>(() =>
    start ? { [start.tool]: start.values } : {}
  );
  const tool = tools.find((t) => t.id === toolId) ?? tools[0];
  if (!tool) {
    return null;
  }
  return (
    <div className="studio-image-pick">
      <div className="studio-image-pick__tools" role="toolbar">
        {tools.map((t) => (
          <button
            aria-pressed={t.id === tool.id}
            className="studio-image-pick__tool"
            key={t.id}
            onClick={() => setToolId(t.id)}
            title={t.blurb}
            type="button"
          >
            {t.name}
          </button>
        ))}
      </div>
      <div className="studio-image-pick__tool-view">
        <ImageToolView
          key={tool.id}
          onAdd={async (file, recipe) => {
            try {
              await onPick(await store(file), recipe);
            } catch (e) {
              toast.error(
                e instanceof Error ? e.message : "Couldn't store the picture"
              );
              throw e;
            }
          }}
          onValues={(values) => {
            rememberValues(tool.id, values);
            setByTool((was) => ({ ...was, [tool.id]: values }));
          }}
          palette={palette}
          target={target}
          tool={tool}
          values={byTool[tool.id] ?? startOf(tool.id)}
        />
      </div>
    </div>
  );
}
