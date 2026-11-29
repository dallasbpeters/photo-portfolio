import { Box, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useSWRConfig } from "swr";
import {
  type KitShader,
  MAX_KIT_SHADERS,
} from "../../../../config/kitShaders.js";
import { useConfirm } from "../../../components/admin/ConfirmProvider";
import { brandKitsApi } from "../../../services/brandKitService";
import { useActiveBrand } from "../../brand/ActiveBrand";
import { newItemId } from "../../io/newItemId";
import type { Svg3dSettings } from "./settings";
import type { Svg3dStage } from "./svgScene";

/**
 * The 3D SVG Studio's other ways out: the solid as a GLB file for a 3D app,
 * and the piece, moving, into the brand kit's shaders, where the guide's
 * Shaders section shows it turning (config/kitShaders.ts KitModel).
 */

const saveFile = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

const FILE_SAFE = /[^\w-]+/g;

/** The piece as it is saved: the SVG, the settings, and a copy of the shader behind. */
const pieceOf = (
  id: string,
  name: string,
  svg: string,
  settings: Svg3dSettings,
  backShader: KitShader | null
): KitShader => ({
  id,
  // A copy, not a link: the piece keeps its background if that shader is
  // later changed or removed.
  ...(backShader?.imageFit ? { imageFit: backShader.imageFit } : {}),
  layers: backShader ? structuredClone(backShader.layers) : [],
  // As set: it spins in the guide only if Spin is on here.
  model: { settings: settings as unknown as Record<string, unknown>, svg },
  name,
});

/** The id of the opened piece when it is still in the kit, else null. */
const stillSaved = (
  current: KitShader[],
  updating: { id: string } | null
): string | null =>
  updating && current.some((s) => s.id === updating.id) ? updating.id : null;

const savedNote = (replaced: boolean, piece: string, kit: string) =>
  replaced
    ? `Updated ${piece} in ${kit}`
    : `Saved to ${kit}: it shows in the guide's Shaders`;

/** The kit's shaders with the piece in its old place, or added at the end. */
const withPiece = (current: KitShader[], piece: KitShader): KitShader[] =>
  current.some((s) => s.id === piece.id)
    ? current.map((s) => (s.id === piece.id ? piece : s))
    : [...current, piece];

export function Svg3dExports({
  backShader,
  disabled,
  name,
  onSaved,
  opened,
  settings,
  stage,
  svg,
}: {
  /** The kit shader behind the solid, saved with the piece so it plays there too. */
  backShader: KitShader | null;
  disabled: boolean;
  /** What the SVG is called, for the file and the kit. */
  name: string;
  /** Told of the piece once it is saved, so the next save updates it. */
  onSaved?: (piece: KitShader) => void;
  /** The saved piece open now: saving updates it rather than adding a copy. */
  opened?: { id: string; name: string } | null;
  settings: () => Svg3dSettings;
  stage: () => Svg3dStage | null;
  svg: string;
}) {
  const kit = useActiveBrand()?.kit ?? null;
  const { prompt } = useConfirm();
  const { mutate } = useSWRConfig();
  const [busy, setBusy] = useState(false);

  const downloadGlb = async () => {
    const s = stage();
    if (!s) {
      return;
    }
    setBusy(true);
    try {
      const file = name.replace(FILE_SAFE, "-").toLowerCase() || "svg-3d";
      saveFile(await s.glb(), `${file}.glb`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't make the GLB");
    } finally {
      setBusy(false);
    }
  };

  /** Asks for a name for a new piece; null when the person cancels. */
  const askName = async (): Promise<string | null> =>
    (
      await prompt({
        confirmLabel: "Save to brand",
        defaultValue: name === "As it was made" ? "3D mark" : `${name} in 3D`,
        placeholder: "Glass mark",
        title: `Save this 3D piece to ${kit?.name ?? "the brand"}'s shaders`,
      })
    )?.trim() || null;

  const saveToKit = async (asNew: boolean) => {
    if (!kit) {
      return;
    }
    const updating = asNew ? null : (opened ?? null);
    const called = updating ? updating.name : await askName();
    if (!called) {
      return;
    }
    setBusy(true);
    try {
      // Onto the kit as it is now on the server: the save replaces the whole
      // document, and a stale copy would drop anything saved since.
      const fresh = await brandKitsApi.get(kit.id);
      const current = fresh.doc.shaders;
      const keepId = stillSaved(current, updating);
      const replacing = keepId !== null;
      if (!replacing && current.length >= MAX_KIT_SHADERS) {
        toast.error(`${kit.name} already has ${MAX_KIT_SHADERS} shaders.`);
        return;
      }
      const piece = pieceOf(
        keepId ?? newItemId(),
        called,
        svg,
        settings(),
        backShader
      );
      await brandKitsApi.save(kit.id, {
        ...fresh.doc,
        shaders: withPiece(current, piece),
      });
      await mutate((key) => Array.isArray(key) && key[0] === "brand-kits");
      onSaved?.(piece);
      toast.success(savedNote(replacing, called, kit.name));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save it");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        className="studio__button"
        disabled={disabled || busy}
        onClick={() => void downloadGlb()}
        title="The solid as a 3D file, for Blender, Spline or a website"
        type="button"
      >
        <Box size={14} /> Download GLB
      </button>
      {kit ? (
        <button
          className="studio__button"
          disabled={disabled || busy}
          onClick={() => void saveToKit(false)}
          title={
            opened
              ? `Save the changes to ${opened.name} in the brand`
              : "Keep it with the brand's shaders and in its guide"
          }
          type="button"
        >
          <Sparkles size={14} />{" "}
          {opened ? `Update ${opened.name}` : "Save to brand shaders"}
        </button>
      ) : null}
      {kit && opened ? (
        <button
          className="studio__button"
          disabled={disabled || busy}
          onClick={() => void saveToKit(true)}
          title="Keep this as a new piece, and leave the one opened as it was"
          type="button"
        >
          Save as new
        </button>
      ) : null}
    </>
  );
}
