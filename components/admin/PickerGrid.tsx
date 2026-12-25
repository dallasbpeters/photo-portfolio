import { optimizedImageSrc } from "../OptimizedImage";

/**
 * The image picker's tiles (BrandImagePicker.tsx): one button per picture,
 * marked when it is already added. Shared by its library tabs.
 */

export interface Pick {
  id: string;
  label?: string;
  /** Turns the picture into a durable address of ours. */
  resolve: () => Promise<string>;
  thumb: string;
  /** For "already added": the address as it would be stored, when known. */
  url: string | null;
}

export const kept = (url: string) => () => Promise.resolve(url);

/** A tile's picture: wide enough for the full-screen picker's 10rem tiles. */
const THUMB_WIDTH = 384;
const THUMB_QUALITY = 75;

export function Grid({
  items,
  onPick,
  taken,
}: {
  items: Pick[];
  onPick: (p: Pick) => void;
  taken: Set<string>;
}) {
  return (
    <div className="brand-images__grid">
      {items.map((p) => {
        const added = p.url !== null && taken.has(p.url);
        return (
          <button
            aria-label={added ? "Already added" : p.label || "Add this image"}
            aria-pressed={added}
            className="brand-images__pick"
            disabled={added}
            key={p.id}
            onClick={() => onPick(p)}
            type="button"
          >
            {/* A small copy, not the original: a grid of full-size photos
                decoded at once stalls the page. */}
            <img
              alt=""
              decoding="async"
              height={96}
              loading="lazy"
              src={optimizedImageSrc(p.thumb, THUMB_WIDTH, THUMB_QUALITY)}
              width={96}
            />
          </button>
        );
      })}
    </div>
  );
}
