import { useState } from "react";
import { toast } from "sonner";
import { portfolioService } from "../../services/portfolioService";
import { useActiveBrand } from "../brand/ActiveBrand";
import { ImageToolView } from "./ImageToolView";
import { lastValues, rememberValues } from "./presets";
import { DEFAULT_PALETTE, defaultsOf, IMAGE_TOOLS } from "./tools";
import type { StudioValues } from "./types";
import "./StudioImagePick.css";

/**
 * The Studio's picture tools inside the image picker: Background Studio
 * first, then the mesh, liquid, pattern, gradient and the rest, each with
 * every control it has in the Studio. The picture made is stored and becomes
 * the image chosen.
 */

const TOOLS = IMAGE_TOOLS.filter(
  (tool) => (tool.group ?? "Images") === "Images"
);

const startOf = (id: string): StudioValues | undefined => {
  const tool = TOOLS.find((t) => t.id === id);
  const last = lastValues(id);
  return tool && last ? { ...defaultsOf(tool.params), ...last } : undefined;
};

export function StudioImagePick({ onPick }: { onPick: (url: string) => void }) {
  const brand = useActiveBrand();
  const entries = brand?.kit?.resolvedDoc.palette ?? [];
  const palette =
    entries.length > 0 ? entries.map((p) => p.value) : DEFAULT_PALETTE;
  const [toolId, setToolId] = useState(TOOLS[0]?.id ?? "");
  const [byTool, setByTool] = useState<Record<string, StudioValues>>({});
  const tool = TOOLS.find((t) => t.id === toolId) ?? TOOLS[0];
  if (!tool) {
    return null;
  }
  return (
    <div className="studio-image-pick">
      <div className="studio-image-pick__tools" role="toolbar">
        {TOOLS.map((t) => (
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
          onAdd={async (file) => {
            try {
              const { url } = await portfolioService.uploadImageFile(
                file,
                undefined,
                "boards/uploads"
              );
              onPick(url);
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
          target={{ label: "Use this image", where: "image" }}
          tool={tool}
          values={byTool[tool.id] ?? startOf(tool.id)}
        />
      </div>
    </div>
  );
}
