import BookmarkAdd01Icon from "@hugeicons-pro/core-stroke-sharp/BookmarkAdd01Icon";
import Copy01Icon from "@hugeicons-pro/core-stroke-standard/Copy01Icon";
import { useState } from "react";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import { useConfirm } from "../../components/admin/ConfirmProvider";
import { type KitDrawing, MAX_KIT_DRAWINGS } from "../../config/kitDrawings";
import { brandKitsApi } from "../../services/brandKitService";
import { useActiveBrand } from "../brand/ActiveBrand";
import { newItemId } from "../io/newItemId";
import { ActionButton } from "./ActionButton";
import { drawingKindOf } from "./generators/brandDrawingShapes";
import {
  brandDrawingName,
  brandDrawingsTool,
  groundOf,
  paintsOf,
} from "./generators/brandDrawings";
import type { RenderContext, StudioValues } from "./types";

/**
 * The settings as they are kept in a kit: the colors written out (an empty
 * color means "the brand's", which a guide drawing it later can't look up),
 * and nothing but plain values.
 */
export const drawingRecipe = (
  values: StudioValues,
  ctx: RenderContext
): KitDrawing["values"] => {
  const paints = paintsOf(values, ctx);
  const kept = Object.fromEntries(
    Object.entries(values).filter(
      (entry): entry is [string, boolean | number | string] => entry[1] !== null
    )
  );
  const bg = groundOf(values, ctx);
  return {
    ...kept,
    accentColor: paints.accent,
    lineColor: paints.line,
    ...(bg ? { bg } : {}),
  };
};

/**
 * Brand Drawings' ways out beside the Studio's downloads: Copy SVG, for
 * pasting straight into a design file, and Save to brand kit, which keeps the
 * drawing by name in the active brand's kit, where the guide shows it with
 * its SVG and the kit's SVG pickers offer it.
 */
export function BrandDrawingSaves({
  ctx,
  values,
}: {
  ctx: RenderContext;
  values: StudioValues;
}) {
  const active = useActiveBrand();
  const { prompt } = useConfirm();
  const { mutate } = useSWRConfig();
  const [busy, setBusy] = useState(false);
  const kit = active?.kit;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        brandDrawingsTool.render(values, ctx)
      );
      toast.success("Copied the SVG");
    } catch {
      toast.error("Couldn't copy. Use Download SVG instead.");
    }
  };

  const save = async () => {
    if (!kit) {
      toast.error("Pick a brand at the top of the Studio first.");
      return;
    }
    if (busy) {
      return;
    }
    const name = (
      await prompt({
        confirmLabel: "Save to brand",
        defaultValue: brandDrawingName(values),
        placeholder: "Flow Lines band",
        title: `Save this drawing to ${kit.name}`,
      })
    )?.trim();
    if (!name) {
      return;
    }
    setBusy(true);
    try {
      // The kit as the server has it now: the save replaces the whole
      // document, so a stale copy would drop anything saved meanwhile.
      const fresh = await brandKitsApi.get(kit.id);
      const current = fresh.doc.drawings ?? [];
      if (current.length >= MAX_KIT_DRAWINGS) {
        throw new Error(
          `${kit.name} already holds ${MAX_KIT_DRAWINGS} drawings. Remove one in its guide first.`
        );
      }
      const drawing: KitDrawing = {
        drawing: drawingKindOf(values.drawing),
        id: newItemId(),
        name,
        size: { h: ctx.height, w: ctx.width },
        values: drawingRecipe(values, ctx),
      };
      await brandKitsApi.save(kit.id, {
        ...fresh.doc,
        drawings: [...current, drawing],
      });
      await mutate((key) => Array.isArray(key) && key[0] === "brand-kits");
      toast.success(`Saved "${name}" to ${kit.name}'s drawings`);
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Couldn't save the drawing."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <ActionButton
        icon={Copy01Icon}
        label="Copy SVG"
        onClick={() => void copy()}
        tip="the drawing as SVG code, ready to paste into a design file"
      />
      {active?.client ? null : (
        <ActionButton
          icon={BookmarkAdd01Icon}
          label="Save to brand kit"
          onClick={() => void save()}
          tip="kept by name in the brand's drawings, shown in its guide with its SVG"
        />
      )}
    </>
  );
}
