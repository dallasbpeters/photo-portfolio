import { useState } from "react";
import { useCollectionImages } from "../../../hooks/useCollectionImages";
import { useCollections } from "../../../hooks/useCollections";
import { guideReader } from "../../../services/guideReader";

/**
 * BrandImagePick's Collections group: every collection in the Library by
 * name, and the pictures of the one chosen, a click from the menu rather
 * than behind More pictures. The brand's own library collection is already
 * a group above, so it is left out here. A guide's reader has no Library
 * (collections are admin-only), so it shows nothing.
 */
export function CollectionPicks({
  libraryId,
  onPick,
  value,
}: {
  libraryId: string | null;
  onPick: (url: string) => void;
  value: string;
}) {
  const { collections } = useCollections(!guideReader());
  const others = collections.filter((c) => c.id !== libraryId);
  const [chosen, setChosen] = useState<string | null>(null);
  const id = chosen ?? others[0]?.id ?? null;
  const { images, isLoading } = useCollectionImages(id);
  if (others.length === 0) {
    return null;
  }
  return (
    <section className="image-pick__group">
      <p className="creative__label">Collections</p>
      <div className="image-pick__collections">
        {others.map((c) => (
          <button
            aria-pressed={c.id === id}
            className="image-pick__collection"
            key={c.id}
            onClick={() => setChosen(c.id)}
            type="button"
          >
            {c.name}
          </button>
        ))}
      </div>
      {isLoading ? <p className="creative__hint">Loading…</p> : null}
      {!isLoading && images.length === 0 ? (
        <p className="creative__hint">No pictures in this collection.</p>
      ) : null}
      <div className="image-pick__grid">
        {images.map((item) => (
          <button
            aria-label={item.title || item.alt || "Use this picture"}
            aria-pressed={item.url === value}
            className="image-pick__tile"
            key={item.id}
            onClick={() => onPick(item.url)}
            title={item.title || undefined}
            type="button"
          >
            <img alt="" height={64} loading="lazy" src={item.url} width={64} />
          </button>
        ))}
      </div>
    </section>
  );
}
