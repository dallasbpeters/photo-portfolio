import { isKitModel, type KitShader } from "../../../../config/kitShaders.js";
import { useActiveBrand } from "../../brand/ActiveBrand";
import { KitShaderPreview } from "../../brand/KitShaderPreview";

/**
 * The 3D pieces already saved to the brand, to open and keep working on:
 * a piece opens as it was saved (its SVG, material, light, turn and what is
 * behind it), and saving it again updates it in place instead of adding a
 * copy.
 */

export type KitPiece = KitShader & { model: NonNullable<KitShader["model"]> };

export const useKitPieces = (): KitPiece[] =>
  (useActiveBrand()?.kit?.resolvedDoc.shaders ?? []).filter(
    (s): s is KitPiece => isKitModel(s)
  );

export function SavedPieces({
  onOpen,
  opened,
}: {
  onOpen: (piece: KitPiece) => void;
  /** The id of the piece open now, if one is. */
  opened: string | null;
}) {
  const pieces = useKitPieces();
  if (pieces.length === 0) {
    return null;
  }
  return (
    <section className="svg3d__source">
      <span className="svg3d__heading">Saved in the brand</span>
      <div className="svg3d__shaders">
        {pieces.map((piece) => (
          <button
            aria-pressed={piece.id === opened}
            className="svg3d__shader"
            key={piece.id}
            onClick={() => onOpen(piece)}
            title={`Open ${piece.name}`}
            type="button"
          >
            <span className="svg3d__shader-art">
              <KitShaderPreview shader={piece} />
            </span>
            <span className="svg3d__shader-name">{piece.name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
