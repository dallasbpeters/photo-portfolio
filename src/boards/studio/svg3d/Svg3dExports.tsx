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

export function Svg3dExports({
  backShader,
  disabled,
  name,
  settings,
  stage,
  svg,
}: {
  /** The kit shader behind the solid, saved with the piece so it plays there too. */
  backShader: KitShader | null;
  disabled: boolean;
  /** What the SVG is called, for the file and the kit. */
  name: string;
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

  const saveToKit = async () => {
    if (!kit) {
      return;
    }
    const called = (
      await prompt({
        confirmLabel: "Save to brand",
        defaultValue: name === "As it was made" ? "3D mark" : `${name} in 3D`,
        placeholder: "Glass mark",
        title: `Save this 3D piece to ${kit.name}'s shaders`,
      })
    )?.trim();
    if (!called) {
      return;
    }
    setBusy(true);
    try {
      // Onto the kit as it is now on the server: the save replaces the whole
      // document, and a stale copy would drop anything saved since.
      const fresh = await brandKitsApi.get(kit.id);
      const current = fresh.doc.shaders;
      if (current.length >= MAX_KIT_SHADERS) {
        toast.error(`${kit.name} already has ${MAX_KIT_SHADERS} shaders.`);
        return;
      }
      const piece: KitShader = {
        id: newItemId(),
        // A copy, not a link: the piece keeps its background if that
        // shader is later changed or removed.
        ...(backShader?.imageFit ? { imageFit: backShader.imageFit } : {}),
        layers: backShader ? structuredClone(backShader.layers) : [],
        model: {
          settings: { ...settings(), autoRotate: true } as unknown as Record<
            string,
            unknown
          >,
          svg,
        },
        name: called,
      };
      await brandKitsApi.save(kit.id, {
        ...fresh.doc,
        shaders: [...current, piece],
      });
      await mutate((key) => Array.isArray(key) && key[0] === "brand-kits");
      toast.success(`Saved to ${kit.name}: it turns in the guide's Shaders`);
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
          onClick={() => void saveToKit()}
          title="Keep it, moving, with the brand's shaders and in its guide"
          type="button"
        >
          <Sparkles size={14} /> Save to brand shaders
        </button>
      ) : null}
    </>
  );
}
