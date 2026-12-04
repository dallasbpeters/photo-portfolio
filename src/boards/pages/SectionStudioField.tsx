import { useState } from "react";
import type { SectionImage } from "../../../config/pageSectionStyle.js";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { StudioImagePick } from "../studio/StudioImagePick";
import { IMAGE_TOOLS } from "../studio/tools";

/**
 * A section's background made in the Studio: any of its picture tools, with
 * every control. The tool and its settings stay on the section, so "Edit in
 * Studio" opens it again exactly as it was left.
 */
export function SectionStudioField({
  image,
  onChange,
}: {
  image?: SectionImage;
  onChange: (image: SectionImage) => void;
}) {
  const [open, setOpen] = useState(false);
  const studio = image?.studio;
  const toolName = IMAGE_TOOLS.find((t) => t.id === studio?.tool)?.name;
  return (
    <>
      <button
        className="page-builder__button"
        onClick={() => setOpen(true)}
        type="button"
      >
        {studio
          ? `Edit in Studio (${toolName ?? studio.tool})`
          : "Make a background in the Studio"}
      </button>
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent size="full">
          <DialogHeader>
            <DialogTitle>Section background</DialogTitle>
          </DialogHeader>
          {open ? (
            <StudioImagePick
              onPick={(url, recipe) => {
                onChange({
                  fit: image?.fit ?? "cover",
                  opacity: image?.opacity ?? 100,
                  position: image?.position ?? "center",
                  studio: { tool: recipe.tool, values: recipe.values },
                  url,
                });
                setOpen(false);
              }}
              start={studio}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
