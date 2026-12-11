import { useState } from "react";
import type { FramerValue } from "../../../config/framerComponent.js";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { StudioImagePick } from "../studio/StudioImagePick";
import { IMAGE_TOOLS } from "../studio/tools";
import type { StudioValues } from "../studio/types";
// The review editor's field rules first: the builder's refine them.
import "../../components/admin/ReviewConceptsEditor.css";
import "./PageFields.css";

interface CardStudio {
  tool: string;
  url: string;
  values: StudioValues;
}

const studioOf = (value: FramerValue | undefined): CardStudio | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const { tool, url, values } = value;
  return typeof tool === "string" &&
    typeof url === "string" &&
    values &&
    typeof values === "object" &&
    !Array.isArray(values)
    ? { tool, url, values: values as unknown as StudioValues }
    : null;
};

/**
 * A Stage Menu card's background made in the Studio, as a page section's is
 * (SectionStudioField): any picture tool, kept with its settings so "Edit in
 * Studio" opens it again as it was left. It shows in place of the card image.
 */
export function CardStudioField({
  value,
  onChange,
}: {
  value: FramerValue | undefined;
  onChange: (v: FramerValue) => void;
}) {
  const [open, setOpen] = useState(false);
  const studio = studioOf(value);
  const toolName = IMAGE_TOOLS.find((t) => t.id === studio?.tool)?.name;
  return (
    <>
      {/* Two to a row only when there are two; one alone takes the row. */}
      <div className={studio ? "page-builder__numbers" : undefined}>
        <button
          className="page-builder__button"
          onClick={() => setOpen(true)}
          type="button"
        >
          {studio
            ? `Edit in the Studio (${toolName ?? studio.tool})`
            : "Make a background in the Studio"}
        </button>
        {studio ? (
          <button
            className="page-builder__button"
            onClick={() => onChange(null)}
            type="button"
          >
            Remove it
          </button>
        ) : null}
      </div>
      <Dialog onOpenChange={setOpen} open={open}>
        <DialogContent size="full">
          <DialogHeader>
            <DialogTitle>Card background</DialogTitle>
          </DialogHeader>
          {open ? (
            <StudioImagePick
              onPick={(url, recipe) => {
                onChange(
                  JSON.parse(
                    JSON.stringify({
                      tool: recipe.tool,
                      url,
                      values: recipe.values,
                    })
                  )
                );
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
